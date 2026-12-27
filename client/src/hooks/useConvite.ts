import { useEffect, useState } from 'react';

/** Copia o link da sala e avisa por dois segundos que deu certo. */
export function useConvite(debateId: string) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const espera = setTimeout(() => setCopiado(false), 2_000);
    return () => clearTimeout(espera);
  }, [copiado]);

  const copiar = async () => {
    const link = `${window.location.origin}/debate/${debateId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
    } catch {
      window.prompt('Copie o convite:', link);
    }
  };

  return { copiado, copiar };
}
