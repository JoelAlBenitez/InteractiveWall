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

  useEffect(() => {
    if (!uid) return undefined
    cursorRef.current = null
    return subscribeToProfilePosts(uid, type, (next, nextCursor) => {
      setState({ uid, type, posts: next, cursor: nextCursor, loading: false, hasMore: next.length === 25, error: '' })
      if (nextCursor) cursorRef.current = nextCursor
    }, () => setState({ uid, type, posts: [], cursor: null, loading: false, hasMore: false, error: 'No se pudieron cargar estas publicaciones.' }))
  }, [uid, type])

  const loadMore = useCallback(async () => {
    if (!cursorRef.current || !hasMore) return
    try {
      const result = await fetchMoreProfilePosts(uid, type, cursorRef.current)
      cursorRef.current = result.cursor
      setState((current) => current.uid === uid && current.type === type ? { ...current, posts: [...current.posts, ...result.posts.filter((post) => !current.posts.some((item) => item.id === post.id))], cursor: result.cursor, hasMore: result.posts.length === 25 } : current)
    } catch { setState((current) => ({ ...current, error: 'No se pudieron cargar más publicaciones.' })) }
  }, [uid, type, hasMore])

  return { posts, loading, hasMore, error, loadMore }
}
