import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { subscribeToCommentEngagement, toggleCommentReaction } from '../services/interactionService'
import { DEFAULT_AVATAR } from '../services/authService'

export default function CommentItem({ comment, postId, onReply, onRequireAuth, depth = 0 }) {
  const { user, profile } = useAuth()
  const [engagement, setEngagement] = useState({ likes: 0, dislikes: 0, reaction: null })
  const [error, setError] = useState('')
  const { reaction } = engagement

  useEffect(() => subscribeToCommentEngagement(postId, comment.id, user?.uid, setEngagement, (cause) => {
    console.error('Error al cargar reacciones del comentario:', cause)
    setError('No se pudieron cargar las reacciones.')
  }), [postId, comment.id, user?.uid])

  async function react(type) {
    if (!user) { onRequireAuth(); return }
    if (!profile) { setError('Estamos cargando tu perfil. Inténtalo de nuevo en un momento.'); return }
    setError('')
    try { await toggleCommentReaction({ postId, commentId: comment.id, user, profile, type }) }
    catch (cause) {
      console.error('Error al reaccionar al comentario:', cause)
      setError('No se pudo guardar la reacción. Inténtalo de nuevo.')
    }
  }

  const date = comment.createdAt?.toDate ? comment.createdAt.toDate().toLocaleDateString('es-DO') : 'ahora'
  return <div className="comment-thread">
    <article className={`comment-item ${depth > 0 ? 'comment-reply' : ''}`} style={depth > 0 ? { paddingLeft: `${Math.min(depth, 4) * 12}px` } : undefined}>
      <img src={comment.author?.photoProfile || DEFAULT_AVATAR} alt=""/>
      <div className="comment-body">
        <div className="comment-author"><b>@{comment.author?.username || 'usuario'}</b><small>{date}</small></div>
        <p>{comment.text}</p>
        <div className="comment-actions">
          <button className={reaction === 'like' ? 'chosen' : ''} onClick={() => react('like')} aria-label="Me gusta este comentario" aria-pressed={reaction === 'like'}>👍 {engagement.likes}</button>
          <button className={reaction === 'dislike' ? 'chosen' : ''} onClick={() => react('dislike')} aria-label="No me gusta este comentario" aria-pressed={reaction === 'dislike'}>👎 {engagement.dislikes}</button>
          <button onClick={() => onReply(comment.id)}>Responder</button>
        </div>
        {error && <small className="form-error" role="alert">{error}</small>}
      </div>
    </article>
    {comment.replies?.map((reply) => <CommentItem key={reply.id} comment={reply} postId={postId} onReply={onReply} onRequireAuth={onRequireAuth} depth={depth + 1}/>)}</div>
}
