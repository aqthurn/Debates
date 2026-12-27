import { useEffect, useState } from 'react';

/** Segundos até o prazo. É só exibição: quem encerra o turno é o servidor. */
export function useCronometro(prazo: number | null): number | null {
  const [agora, setAgora] = useState(Date.now);

  useEffect(() => {
    if (prazo === null) return;
    const atualizar = () => setAgora(Date.now());
    atualizar();
    const intervalo = setInterval(atualizar, 250);
    return () => clearInterval(intervalo);
  }, [prazo]);

  return prazo === null ? null : Math.max(0, Math.ceil((prazo - agora) / 1000));
}
