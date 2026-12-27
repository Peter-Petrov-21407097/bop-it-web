
import { useEffect, useRef, useState } from "react";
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

function App() {
  const [nome, setNome] = useState("");
  const [jogador, setJogador] = useState("Convidado");

  const [classificacao] = useState<Jogador[]>(
    classificacaoInicial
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

  // Registar jogador
  function registarJogador() {
    if (nome.trim() === "") {
      alert("Introduz o nome do jogador.");
      return;
    }

    setJogador(nome.trim());
    setNome("");
  }

  // Iniciar jogo
  function iniciarJogo() {
    const primeiroLed = Math.floor(Math.random() * 6) + 1;

    setPontuacao(0);
    setTempoLimite(5000);
    setTempoRestante(5000);

    setLedAtivo(primeiroLed);
    setMensagem("Encontra o LED aceso!");

    inicioDesafio.current = Date.now();

    setJogoAtivo(true);
  }

  // Terminar jogo
  function terminarJogo(texto: string) {
    setJogoAtivo(false);
    setLedAtivo(0);
    setMensagem(texto);
  }

  // Clicar num dos seis LEDs
  function clicarLed(numero: number) {
    if (!jogoAtivo) return;

    if (numero === ledAtivo) {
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
  }, [jogoAtivo, tempoLimite]);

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
            <span>ARMAZENAMENTO LOCAL · DADOS DE TESTE</span>
            <h2>Classificação</h2>
            <p>
              Resultados de exemplo dos jogadores.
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
                <tr key={item.nome}>
                  <td>{index + 1}</td>
                  <td>{item.nome}</td>
                  <td>{item.pontuacao} pts</td>
                  <td>{item.tempo} ms</td>
                </tr>
              ))}
            </tbody>
          </table>

        </section>

      </main>

      <footer>
        BOP IT · Projeto ESP32-S3
      </footer>

    </div>
  );
}

export default App;
