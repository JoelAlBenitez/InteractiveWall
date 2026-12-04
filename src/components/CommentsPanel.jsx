import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { addComment, subscribeToComments } from '../services/interactionService'
import { DEFAULT_AVATAR } from '../services/authService'

export default function CommentsPanel({ post, onClose, onRequestAuth }) {
  const { user, profile } = useAuth()
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => subscribeToComments(post.id, setComments, () => setError('No se pudieron cargar los comentarios.')), [post.id])

  async function submit(event) {
    event.preventDefault()
    if (!user) { onRequestAuth(); return }
    try {
      await addComment({ postId: post.id, user, profile, text, parentCommentId: replyTo })
      setText(''); setReplyTo(null); setError('')
    } catch (cause) { setError(cause.code === 'permission-denied' ? 'Firebase rechazó el comentario. Revisa las reglas.' : cause.message) }
  }
  function renderComment(comment, isReply = false) {
    return <article className={`comment-item ${isReply ? 'comment-reply' : ''}`} key={comment.id}><img src={comment.author?.photoProfile || DEFAULT_AVATAR} alt=""/><div className="comment-body"><div className="comment-author"><b>@{comment.author?.username || 'usuario'}</b><small>{comment.createdAt?.toDate ? comment.createdAt.toDate().toLocaleDateString('es-DO') : 'ahora'}</small></div><p>{comment.text}</p>{!isReply && <button className="text-button reply-button" onClick={() => { setReplyTo(comment.id); document.querySelector('.comment-composer input')?.focus() }}>Responder</button>}</div></article>
  }

  return <div className="overlay comments-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="comments-panel" role="dialog" aria-modal="true" aria-labelledby="comments-title"><div className="panel-handle"/><div className="comments-header"><div><span className="eyebrow">CONVERSACIÓN</span><h2 id="comments-title">Comentarios</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar comentarios">×</button></div>
    <div className="comment-post-context">{post.text || 'Una publicación de la comunidad'}<button onClick={onClose}>Volver al post ↑</button></div>
    <div className="comments-list">{error && <p className="form-error">{error}</p>}{comments.filter((comment) => !comment.parentCommentId).map((comment) => <div key={comment.id}>{renderComment(comment)}{comments.filter((reply) => reply.parentCommentId === comment.id).map((reply) => renderComment(reply, true))}</div>)}{!comments.length && !error && <div className="comments-empty"><span>✳</span><b>El inicio de una conversación</b><p>Aún no hay comentarios. Comparte la primera idea.</p></div>}</div>
    <form className="comment-composer" onSubmit={submit}>{replyTo && <button className="replying-to" type="button" onClick={() => setReplyTo(null)}>Respondiendo · cancelar ×</button>}<input value={text} onChange={(event) => setText(event.target.value)} maxLength="1000" placeholder={user ? 'Escribe un comentario…' : 'Inicia sesión para comentar'} aria-label="Escribe un comentario"/><button className="primary-button" type="submit">Enviar ↗</button></form>
  </section></div>
}
