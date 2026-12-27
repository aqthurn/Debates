interface Props {
  nome: string;
  legenda: string;
  opcoes: readonly number[];
  valor: number;
  formatar?: (opcao: number) => string;
  aoMudar: (opcao: number) => void;
}

/** Poucas opções ficam todas à vista, em vez de escondidas num select. */
export default function OpcoesEmLinha({ nome, legenda, opcoes, valor, formatar = String, aoMudar }: Props) {
  return (
    <fieldset className="arena-opcoes">
      <legend>{legenda}</legend>
      {opcoes.map((opcao) => (
        <label key={opcao}>
          <input
            type="radio"
            name={nome}
            value={opcao}
            checked={valor === opcao}
            onChange={() => aoMudar(opcao)}
          />
          {formatar(opcao)}
        </label>
      ))}
    </fieldset>
  );
}
