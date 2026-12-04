export default function TextDialog({ text, onClose }) {
  return <div className="overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="text-dialog" role="dialog" aria-modal="true" aria-labelledby="text-dialog-title"><div className="comments-header"><div><span className="eyebrow">TEXTO COMPLETO</span><h2 id="text-dialog-title">Una voz del campus</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar">×</button></div><p>{text}</p></section></div>
}
