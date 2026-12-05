import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { addComment, subscribeToComments } from '../services/interactionService'
import CommentItem from './CommentItem'

export default function CommentsPanel({ post, onClose, onRequestAuth }) {
  const { user, profile } = useAuth()
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const commentTree = useMemo(() => {
    const nodes = new Map(comments.map((comment) => [comment.id, { ...comment, replies: [] }]))
    const roots = []
    nodes.forEach((comment) => {
      const parent = comment.parentCommentId ? nodes.get(comment.parentCommentId) : null
      if (parent) parent.replies.push(comment)
      else roots.push(comment)
    })
    return roots
  }, [comments])

  useEffect(() => subscribeToComments(post.id, setComments, (cause) => {
    console.error('Error al cargar comentarios:', cause)
    setError('No se pudieron cargar los comentarios.')
  }), [post.id])

  async function submit(event) {
    event.preventDefault()
    if (!user) { onRequestAuth(); return }
    if (!profile) { setError('Estamos cargando tu perfil. Inténtalo de nuevo en un momento.'); return }
    if (sending) return
    setSending(true)
    try {
      await addComment({ postId: post.id, user, profile, text, parentCommentId: replyTo })
      setText(''); setReplyTo(null); setError('')
    } catch (cause) {
      console.error('Error al guardar comentario:', cause)
      setError('No se pudo enviar el comentario. Inténtalo de nuevo.')
    } finally { setSending(false) }
  }

  return <div className="overlay comments-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="comments-panel" role="dialog" aria-modal="true" aria-labelledby="comments-title"><div className="panel-handle"/><div className="comments-header"><div><span className="eyebrow">CONVERSACIÓN</span><h2 id="comments-title">Comentarios</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar comentarios">×</button></div>
    <div className="comment-post-context">{post.text || 'Una publicación de la comunidad'}<button onClick={onClose}>Volver al post ↑</button></div>
    <div className="comments-list">{error && <p className="form-error" role="alert">{error}</p>}{commentTree.map((comment) => <CommentItem key={comment.id} comment={comment} postId={post.id} onReply={(id) => { setReplyTo(id); document.querySelector('.comment-composer input')?.focus() }} onRequireAuth={onRequestAuth}/>)}{!comments.length && !error && <div className="comments-empty"><span>✳</span><b>El inicio de una conversación</b><p>Aún no hay comentarios. Comparte la primera idea.</p></div>}</div>
    <form className="comment-composer" onSubmit={submit}>{replyTo && <button className="replying-to" type="button" onClick={() => setReplyTo(null)} disabled={sending}>Respondiendo · cancelar ×</button>}<input value={text} onChange={(event) => setText(event.target.value)} maxLength="1000" placeholder={user ? 'Escribe un comentario…' : 'Inicia sesión para comentar'} aria-label="Escribe un comentario" disabled={sending}/><button className="primary-button" type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar ↗'}</button></form>
  </section></div>
}
