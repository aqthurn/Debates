import { useEffect, useRef } from 'react';

interface Props {
  aberto: boolean;
  aoCancelar: () => void;
  aoConfirmar: () => void;
}

/** <dialog> nativo: o navegador já cuida do foco preso e da tecla Esc. */
export default function DialogoAbandono({ aberto, aoCancelar, aoConfirmar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (aberto) ref.current?.showModal();
    else ref.current?.close();
  }, [aberto]);

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="dialogo-titulo" onClose={aoCancelar}>
      <h2 id="dialogo-titulo">Abandonar o debate?</h2>
      <p>Se você sair agora, a vitória fica com o oponente.</p>
      <div className="dialogo-acoes">
        <button type="button" className="retro-button retro-button-primary" onClick={aoCancelar}>
          Continuar
        </button>
        <button type="button" className="retro-button botao-antitese" onClick={aoConfirmar}>
          Abandonar
        </button>
      </div>
    </dialog>
  );
}
