import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchPostsAfter, fetchRecentPosts, subscribeToRecentPosts } from '../services/postService'

function readableError(error) {
  if (error?.code === 'permission-denied') return 'No pudimos cargar las publicaciones. Inténtalo de nuevo en un momento.'
  return 'No pudimos cargar las publicaciones. Inténtalo de nuevo.'
}

export function useFeed(type) {
  const [result, setResult] = useState({ type, posts: [], cursor: null, hasMore: true, loading: true, error: '' })
  const cursorRef = useRef(null)
  const olderPagesLoaded = useRef(false)
  const historicalHasMore = useRef(true)
  const postsRef = useRef([])
  const active = result.type === type
  const posts = active ? result.posts : []
  const cursor = active ? result.cursor : null
  const hasMore = active ? result.hasMore : true
  const loading = active ? result.loading : true
  const error = active ? result.error : ''

  useEffect(() => {
    cursorRef.current = null
    olderPagesLoaded.current = false
    historicalHasMore.current = true
    postsRef.current = []
    return subscribeToRecentPosts(type, (latest, lastDocument) => {
      const current = postsRef.current
      const next = [...latest, ...current.filter((post) => !latest.some((fresh) => fresh.id === post.id))]
      postsRef.current = next
      setResult({ type, posts: next, cursor: cursorRef.current, hasMore: olderPagesLoaded.current ? historicalHasMore.current : latest.length === 25, loading: false, error: '' })
      if (!olderPagesLoaded.current && lastDocument) {
        cursorRef.current = lastDocument
        setResult((state) => state.type === type ? { ...state, cursor: lastDocument } : state)
      }
    }, (cause) => setResult({ type, posts: postsRef.current, cursor: cursorRef.current, hasMore: false, loading: false, error: readableError(cause) }))
  }, [type])

  const loadMore = useCallback(async () => {
    if (!cursorRef.current || !hasMore) return []
    try {
      const result = await fetchPostsAfter(type, cursorRef.current)
      const additions = result.posts.filter((post) => !postsRef.current.some((item) => item.id === post.id))
      historicalHasMore.current = result.posts.length === 25
      if (result.posts.length) {
        olderPagesLoaded.current = true
        cursorRef.current = result.cursor
        const current = postsRef.current
        const next = [...current, ...result.posts.filter((post) => !current.some((item) => item.id === post.id))]
        postsRef.current = next
        setResult((state) => state.type === type ? { ...state, posts: next, cursor: result.cursor } : state)
      }
      setResult((state) => state.type === type ? { ...state, hasMore: historicalHasMore.current } : state)
      return additions
    } catch (cause) { setResult((state) => state.type === type ? { ...state, error: readableError(cause) } : state); return [] }
  }, [type, hasMore])

  const refresh = useCallback(async () => {
    try {
      const latest = await fetchRecentPosts(type)
      const current = postsRef.current
      const next = [...latest, ...current.filter((post) => !latest.some((fresh) => fresh.id === post.id))]
      postsRef.current = next
      setResult((state) => state.type === type ? { ...state, posts: next, error: '' } : state)
    } catch (cause) { setResult((state) => state.type === type ? { ...state, error: readableError(cause) } : state) }
  }, [type])

  return { posts, cursor, hasMore, loading, error, loadMore, refresh }
}
