import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchMoreProfilePosts, subscribeToProfilePosts } from '../services/profileService'

export function useProfilePosts(uid, type) {
  const [state, setState] = useState({ uid, type, posts: [], cursor: null, loading: true, hasMore: true, error: '' })
  const active = state.uid === uid && state.type === type
  const posts = active ? state.posts : []
  const loading = active ? state.loading : true
  const hasMore = active ? state.hasMore : true
  const error = active ? state.error : ''
  const cursorRef = useRef(null)
  const olderPostsRef = useRef([])
  const olderPagesLoaded = useRef(false)
  const historicalHasMore = useRef(true)

  useEffect(() => {
    if (!uid) return undefined
    cursorRef.current = null
    olderPostsRef.current = []
    olderPagesLoaded.current = false
    historicalHasMore.current = true
    return subscribeToProfilePosts(uid, type, (next, nextCursor) => {
      const posts = [...next, ...olderPostsRef.current.filter((post) => !next.some((fresh) => fresh.id === post.id))]
      setState({ uid, type, posts, cursor: cursorRef.current, loading: false, hasMore: olderPagesLoaded.current ? historicalHasMore.current : next.length === 25, error: '' })
      if (!olderPagesLoaded.current && nextCursor) cursorRef.current = nextCursor
    }, () => setState({ uid, type, posts: [], cursor: null, loading: false, hasMore: false, error: 'No se pudieron cargar estas publicaciones.' }))
  }, [uid, type])

  const loadMore = useCallback(async () => {
    if (!cursorRef.current || !hasMore) return
    try {
      const result = await fetchMoreProfilePosts(uid, type, cursorRef.current)
      cursorRef.current = result.cursor
      olderPagesLoaded.current = true
      historicalHasMore.current = result.posts.length === 25
      const known = olderPostsRef.current
      const additions = result.posts.filter((post) => !known.some((item) => item.id === post.id))
      olderPostsRef.current = [...known, ...additions]
      setState((current) => current.uid === uid && current.type === type ? { ...current, posts: [...current.posts, ...additions.filter((post) => !current.posts.some((item) => item.id === post.id))], cursor: result.cursor, hasMore: historicalHasMore.current } : current)
    } catch { setState((current) => ({ ...current, error: 'No se pudieron cargar más publicaciones.' })) }
  }, [uid, type, hasMore])

  return { posts, loading, hasMore, error, loadMore }
}
