
import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";

interface Jogador {
  nome: string;
  pontuacao: number;
  tempo: number;
}

const classificacaoInicial: Jogador[] = [
  { nome: "Hugo", pontuacao: 485, tempo: 312 },
  { nome: "Mariana", pontuacao: 462, tempo: 338 },
  { nome: "Pedro", pontuacao: 430, tempo: 374 },
  { nome: "Tomás", pontuacao: 398, tempo: 410 },
];

const CHAVE_CLASSIFICACAO = "bop-it-classificacao";
const LIMITE_CLASSIFICACAO = 30;

function obterTempo(pontos: number) {
  if (pontos < 5) return 5000;
  if (pontos < 10) return 4000;
  if (pontos < 15) return 3000;
  if (pontos < 20) return 2500;

  return 2000;
}

function obterNovoLed(atual: number) {
  let novoLed = atual;

  while (novoLed === atual) {
    novoLed = Math.floor(Math.random() * 6) + 1;
  }

  return novoLed;
}

function carregarClassificacao(): Jogador[] {
  const dados = localStorage.getItem(CHAVE_CLASSIFICACAO);

  if (dados) {
    try {
      const resultados = JSON.parse(dados);

      if (Array.isArray(resultados)) {
        return resultados;
      }
    } catch {
      console.log("Erro ao carregar a classificação.");
    }
  }

  localStorage.setItem(
    CHAVE_CLASSIFICACAO,
    JSON.stringify(classificacaoInicial)
  );

  return [...classificacaoInicial];
}

function App() {
  const [nome, setNome] = useState("");
  const [jogador, setJogador] = useState("Convidado");

  const [classificacao, setClassificacao] = useState<Jogador[]>(
    carregarClassificacao
  );

  const [ledAtivo, setLedAtivo] = useState(0);
  const [jogoAtivo, setJogoAtivo] = useState(false);

  const [pontuacao, setPontuacao] = useState(0);
  const [tempoLimite, setTempoLimite] = useState(5000);
  const [tempoRestante, setTempoRestante] = useState(5000);

  const [mensagem, setMensagem] = useState(
    "Pronto para jogar?"
  );

  const inicioDesafio = useRef(0);
  const tempoTotalReacao = useRef(0);
  const numeroRespostas = useRef(0);
  const resultadoGuardado = useRef(false);

  // Registar jogador
  function registarJogador() {
    if (nome.trim() === "") {
      alert("Introduz o nome do jogador.");
      return;
    }

    setJogador(nome.trim());
    setNome("");
  }

  // Guardar resultado da partida
  const guardarResultado = useCallback((pontos: number) => {
    if (resultadoGuardado.current) return;

    resultadoGuardado.current = true;

    const tempoMedio =
      numeroRespostas.current > 0
        ? Math.round(
            tempoTotalReacao.current / numeroRespostas.current
          )
        : 0;

    const novoResultado: Jogador = {
      nome: jogador,
      pontuacao: pontos,
      tempo: tempoMedio,
    };

    setClassificacao((anterior) => {
      const atualizada = [...anterior, novoResultado]
        .sort((a, b) => {
          if (b.pontuacao !== a.pontuacao) {
            return b.pontuacao - a.pontuacao;
          }

          return (
            (a.tempo || Infinity) - (b.tempo || Infinity)
          );
        })
        .slice(0, LIMITE_CLASSIFICACAO);

      localStorage.setItem(
        CHAVE_CLASSIFICACAO,
        JSON.stringify(atualizada)
      );

      return atualizada;
    });
  }, [jogador]);

  // Iniciar jogo
  function iniciarJogo() {
    const primeiroLed = Math.floor(Math.random() * 6) + 1;

    setPontuacao(0);
    setTempoLimite(5000);
    setTempoRestante(5000);

    tempoTotalReacao.current = 0;
    numeroRespostas.current = 0;
    resultadoGuardado.current = false;

    setLedAtivo(primeiroLed);
    setMensagem("Encontra o LED aceso!");

    inicioDesafio.current = Date.now();

    setJogoAtivo(true);
  }

  // Terminar jogo
  const terminarJogo = useCallback((texto: string) => {
    setJogoAtivo(false);
    setLedAtivo(0);
    setMensagem(texto);

    guardarResultado(pontuacao);
  }, [guardarResultado, pontuacao]);

  // Clicar num dos seis LEDs
  function clicarLed(numero: number) {
    if (!jogoAtivo) return;

    if (numero === ledAtivo) {
      const tempoReacao = Date.now() - inicioDesafio.current;

      tempoTotalReacao.current += tempoReacao;
      numeroRespostas.current++;

      const novaPontuacao = pontuacao + 1;

      setPontuacao(novaPontuacao);

      const novoTempo = obterTempo(novaPontuacao);

      setTempoLimite(novoTempo);
      setTempoRestante(novoTempo);

      setLedAtivo(obterNovoLed(numero));

      inicioDesafio.current = Date.now();

      setMensagem("CORRETO! Continua!");
    } else {
      terminarJogo("RESPOSTA ERRADA!");
    }
  }

  // Controlar temporizador
  useEffect(() => {
    if (!jogoAtivo) return;

    const intervalo = setInterval(() => {
      const decorrido = Date.now() - inicioDesafio.current;
      const restante = tempoLimite - decorrido;

      if (restante <= 0) {
        setTempoRestante(0);
        terminarJogo("TEMPO ESGOTADO!");
      } else {
        setTempoRestante(restante);
      }
    }, 50);

    return () => clearInterval(intervalo);
  }, [jogoAtivo, tempoLimite, terminarJogo]);

  // Repor classificação inicial
  function resetarClassificacao() {
    const confirmar = window.confirm(
      "Queres realmente repor a classificação inicial? Os resultados atuais serão apagados."
    );

    if (!confirmar) return;

    const inicial = [...classificacaoInicial];

    setClassificacao(inicial);

    localStorage.setItem(
      CHAVE_CLASSIFICACAO,
      JSON.stringify(inicial)
    );
  }

  return (
    <div className="app">

      <header className="cabecalho">
        <div>
          <h1>BOP IT</h1>
          <span>Backend & Controlo ESP32-S3 · Grupo 4</span>
        </div>

        <div className="estado-ligacao">
          <span className="ponto-verde"></span>
          Simulador ativo
        </div>
      </header>

      <main>

        {/* REGISTO DO JOGADOR */}

        <section className="registo">

          <div className="titulo-seccao">
            <span>SESSÃO ATIVA</span>
            <h2>Registar jogador</h2>
            <p>
              Introduz o nome do jogador antes de iniciar
              uma partida de BOP IT.
            </p>
          </div>

          <div className="formulario">
            <input
              type="text"
              placeholder="Nome do jogador"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              disabled={jogoAtivo}
            />

            <button
              onClick={registarJogador}
              disabled={jogoAtivo}
            >
              Definir jogador
            </button>
          </div>

          <div className="jogador-ativo">
            Jogador ativo: <strong>{jogador}</strong>
          </div>

        </section>

        {/* JOGO */}

        <section className="hardware">

          <div className="titulo-seccao">
            <span>JOGO BOP IT · SIMULAÇÃO</span>
            <h2>Controlo dos seis LEDs</h2>
            <p>
              Carrega no LED aceso antes que o tempo termine.
            </p>
          </div>

          <div className="painel-jogo">

            <div className="dados-jogo">
              <div>
                <span>PONTUAÇÃO</span>
                <strong>{pontuacao}</strong>
              </div>

              <div>
                <span>TEMPO RESTANTE</span>
                <strong>
                  {(tempoRestante / 1000).toFixed(1)}s
                </strong>
              </div>
            </div>

            <div className="barra-tempo">
              <div
                className="barra-tempo-progresso"
                style={{
                  width: `${(tempoRestante / tempoLimite) * 100}%`,
                }}
              ></div>
            </div>

            <p className="mensagem-jogo">{mensagem}</p>

            {!jogoAtivo && (
              <button
                className="botao-iniciar"
                onClick={iniciarJogo}
              >
                Iniciar jogo
              </button>
            )}

          </div>

          <div className="informacao-led">
            {jogoAtivo
              ? `LED ${ledAtivo} ACESO — CARREGA NELE!`
              : "Aguardando início da partida"}
          </div>

          <div className="leds">

            {Array.from({ length: 6 }, (_, index) => {
              const numero = index + 1;

              return (
                <button
                  key={numero}
                  className={`led-card ${
                    ledAtivo === numero ? "ativo" : ""
                  }`}
                  onClick={() => clicarLed(numero)}
                  disabled={!jogoAtivo}
                >
                  <div className={`led led-${numero}`}>
                    {numero}
                  </div>

                  <strong>LED {numero}</strong>

                  <span>
                    {ledAtivo === numero
                      ? "ACESO"
                      : "APAGADO"}
                  </span>
                </button>
              );
            })}

          </div>

        </section>

        {/* CLASSIFICACAO */}

        <section className="classificacao">

          <div className="titulo-seccao">
            <span>ARMAZENAMENTO LOCAL · TOP 30</span>
            <h2>Classificação</h2>
            <p>
              Os 30 melhores resultados ficam guardados neste navegador.
            </p>
          </div>

          <table>
            <thead>
              <tr>
                <th>Posição</th>
                <th>Jogador</th>
                <th>Pontuação</th>
                <th>Tempo médio</th>
              </tr>
            </thead>

            <tbody>
              {classificacao.map((item, index) => (
                <tr key={`${item.nome}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{item.nome}</td>
                  <td>{item.pontuacao} pts</td>
                  <td>
                    {item.tempo > 0 ? `${item.tempo} ms` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            className="botao-reset"
            onClick={resetarClassificacao}
          >
            Repor classificação inicial
          </button>

        </section>

      </main>

      <footer>
        BOP IT · Projeto ESP32-S3
      </footer>

    </div>
  );
}

export default App;
