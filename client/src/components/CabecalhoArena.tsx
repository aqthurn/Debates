import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useConexao } from '../hooks/useConexao';

export default function CabecalhoArena({ children }: { children?: ReactNode }) {
  const conectado = useConexao();

  return (
    <header className="arena-cabecalho">
      <Link className="home-logo" to="/">
        ÁGORA
      </Link>

      <span className="arena-conexao" role="status">
        <span
          aria-hidden="true"
          className={conectado ? 'arena-luz arena-luz-acesa' : 'arena-luz'}
        />
        {conectado ? 'Conectado' : 'Conectando…'}
      </span>

      {children}
    </header>
  );
}
