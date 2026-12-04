import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { getCommentReaction, toggleCommentReaction } from '../services/interactionService'
import { DEFAULT_AVATAR } from '../services/authService'

export default function CommentItem({ comment, postId, isReply, onReply, onRequireAuth }) {
  const { user } = useAuth()
  const [reaction, setReaction] = useState(null)
  useEffect(() => {
    let active = true
    getCommentReaction(postId, comment.id, user?.uid).then((value) => { if (active) setReaction(value) }).catch(() => {})
    return () => { active = false }
  }, [postId, comment.id, user?.uid])
  async function react(type) {
    if (!user) { onRequireAuth(); return }
    const previous = reaction
    setReaction(previous === type ? null : type)
    try { await toggleCommentReaction({ postId, commentId: comment.id, userId: user.uid, type }) }
    catch { setReaction(previous) }
  }
  return <article className={`comment-item ${isReply ? 'comment-reply' : ''}`}><img src={comment.author?.photoProfile || DEFAULT_AVATAR} alt=""/><div className="comment-body"><div className="comment-author"><b>@{comment.author?.username || 'usuario'}</b><small>{comment.createdAt?.toDate ? comment.createdAt.toDate().toLocaleDateString('es-DO') : 'ahora'}</small></div><p>{comment.text}</p><div className="comment-actions"><button className={reaction === 'like' ? 'chosen' : ''} onClick={() => react('like')} aria-label="Me gusta este comentario">♡ {comment.likeCount || 0}</button><button className={reaction === 'dislike' ? 'chosen' : ''} onClick={() => react('dislike')} aria-label="No me gusta este comentario">♡ {comment.dislikeCount || 0}</button>{!isReply && <button onClick={() => onReply(comment.id)}>Responder</button>}</div></div></article>
}
