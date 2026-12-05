import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { subscribeToCommentEngagement, toggleCommentReaction } from '../services/interactionService'
import { DEFAULT_AVATAR } from '../services/authService'

export default function CommentItem({ comment, postId, isReply, onReply, onRequireAuth }) {
  const { user, profile } = useAuth()
  const [engagement, setEngagement] = useState({ likes: 0, dislikes: 0, reaction: null })
  const [error, setError] = useState('')
  const { reaction } = engagement
  useEffect(() => {
    return subscribeToCommentEngagement(postId, comment.id, user?.uid, setEngagement, (cause) => {
      console.error('Error al cargar reacciones del comentario:', cause)
      setError('No se pudieron cargar las reacciones.')
    })
  }, [postId, comment.id, user?.uid])
  async function react(type) {
    if (!user) { onRequireAuth(); return }
    setError('')
    try { await toggleCommentReaction({ postId, commentId: comment.id, user, profile, type }) }
    catch (cause) {
      console.error('Error al reaccionar al comentario:', cause)
      setError('No se pudo guardar la reacción. Inténtalo de nuevo.')
    }
  }
  return <article className={`comment-item ${isReply ? 'comment-reply' : ''}`}><img src={comment.author?.photoProfile || DEFAULT_AVATAR} alt=""/><div className="comment-body"><div className="comment-author"><b>@{comment.author?.username || 'usuario'}</b><small>{comment.createdAt?.toDate ? comment.createdAt.toDate().toLocaleDateString('es-DO') : 'ahora'}</small></div><p>{comment.text}</p><div className="comment-actions"><button className={reaction === 'like' ? 'chosen' : ''} onClick={() => react('like')} aria-label="Me gusta este comentario" aria-pressed={reaction === 'like'}>👍 {engagement.likes}</button><button className={reaction === 'dislike' ? 'chosen' : ''} onClick={() => react('dislike')} aria-label="No me gusta este comentario" aria-pressed={reaction === 'dislike'}>👎 {engagement.dislikes}</button>{!isReply && <button onClick={() => onReply(comment.id)}>Responder</button>}</div>{error && <small className="form-error" role="alert">{error}</small>}</div></article>
}
