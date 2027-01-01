import { supabase } from "./supabase";
import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";

interface Jogador {
  nome: string;
  pontuacao: number;
  tempo: number;
}

interface PortaSerial {
  readable: ReadableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
}

interface SerialAPI {
  requestPort: () => Promise<PortaSerial>;
}

interface EventoBotao {
  button: number;
}

const LIMITE_CLASSIFICACAO = 30;

function obterTempo(pontos: number) {
  if (pontos < 5) return 7000;
  if (pontos < 10) return 6000;
  if (pontos < 15) return 5000;
  if (pontos < 20) return 4000;

  return 3500;
}

function obterNovoLed(atual: number) {
  let novoLed = atual;

  while (novoLed === atual) {
    novoLed = Math.floor(Math.random() * 5) + 1;
  }

  return novoLed;
}

function App() {
  const [nome, setNome] = useState("");
  const [jogador, setJogador] = useState("Convidado");

  const [classificacao, setClassificacao] = useState<Jogador[]>([]);

  const [espLigada, setEspLigada] = useState(false);
  const [estadoSerial, setEstadoSerial] = useState("ESP32 desligada");

  const [estadoRealtime, setEstadoRealtime] = useState(
    "A ligar ao Supabase..."
  );

  const clicarLedRef = useRef<(numero: number) => void>(() => {});
  const usbLigadaRef = useRef(false);

  const [ledAtivo, setLedAtivo] = useState(0);
  const [jogoAtivo, setJogoAtivo] = useState(false);

  const [pontuacao, setPontuacao] = useState(0);
  const [tempoLimite, setTempoLimite] = useState(7000);
  const [tempoRestante, setTempoRestante] = useState(7000);

  const [mensagem, setMensagem] = useState(
    "Pronto para jogar?"
  );

  const inicioDesafio = useRef(0);
  const tempoTotalReacao = useRef(0);
  const numeroRespostas = useRef(0);
  const resultadoGuardado = useRef(false);

  // Carregar classificacao do Supabase
  useEffect(() => {
    async function carregarClassificacao() {
      const { data, error } = await supabase
        .from("scores")
        .select("player, score, avg_reaction_ms, rounds")
        .order("score", { ascending: false })
        .order("avg_reaction_ms", { ascending: true })
        .limit(LIMITE_CLASSIFICACAO);

      if (error) {
        console.error("Erro ao carregar classificacao:", error);
        return;
      }

      const resultados: Jogador[] = data.map((item) => ({
        nome: item.player,
        pontuacao: item.score,
        tempo: item.avg_reaction_ms,
      }));

      setClassificacao(resultados);
    }

    carregarClassificacao();
  }, []);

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
  const guardarResultado = useCallback(async (pontos: number) => {
    if (resultadoGuardado.current) return;

    resultadoGuardado.current = true;

    const tempoMedio =
      numeroRespostas.current > 0
        ? Math.round(
            tempoTotalReacao.current / numeroRespostas.current
          )
        : 0;

    const { data, error } = await supabase.rpc("submit_score", {
      p_player: jogador,
      p_score: pontos,
      p_avg_reaction_ms: tempoMedio,
      p_rounds: numeroRespostas.current,
    });

    if (error) {
      console.error("Erro ao guardar resultado:", error);
      alert("Não foi possível guardar o resultado na classificação.");
      return;
    }

    if (data !== true) {
      alert("O resultado não foi aceite.");
      return;
    }

    const { data: resultados, error: erroLeitura } = await supabase
      .from("scores")
      .select("player, score, avg_reaction_ms, rounds")
      .order("score", { ascending: false })
      .order("avg_reaction_ms", { ascending: true })
      .limit(LIMITE_CLASSIFICACAO);

    if (erroLeitura) {
      console.error("Erro ao atualizar classificação:", erroLeitura);
      alert("Resultado guardado, mas não foi possível atualizar a classificação.");
      return;
    }

    setClassificacao(
      resultados.map((item) => ({
        nome: item.player,
        pontuacao: item.score,
        tempo: item.avg_reaction_ms,
      }))
    );
  }, [jogador]);

  // Iniciar jogo
  function iniciarJogo() {
    const primeiroLed = Math.floor(Math.random() * 5) + 1;

    setPontuacao(0);
    setTempoLimite(7000);
    setTempoRestante(7000);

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

  // Clicar num dos cinco LEDs
  function clicarLed(numero: number) {
    if (!jogoAtivo) return;

    if (numero === ledAtivo) {
      const tempoReacao = Date.now() - inicioDesafio.current;

      tempoTotalReacao.current += tempoReacao;
      numeroRespostas.current++;

      let pontosGanhos = 1;

      if (tempoReacao <= tempoLimite * 0.4) {
        pontosGanhos = 3;
      } else if (tempoReacao <= tempoLimite * 0.8) {
        pontosGanhos = 2;
      }

      const novaPontuacao = pontuacao + pontosGanhos;

      setPontuacao(novaPontuacao);

      const novoTempo = obterTempo(novaPontuacao);

      setTempoLimite(novoTempo);
      setTempoRestante(novoTempo);

      setLedAtivo(obterNovoLed(numero));

      inicioDesafio.current = Date.now();

      setMensagem(`CORRETO! +${pontosGanhos} pontos!`);
    } else {
      terminarJogo("RESPOSTA ERRADA!");
    }
  }

  // Manter a função de jogo atualizada para os eventos recebidos
  clicarLedRef.current = clicarLed;

  // Receber eventos dos botoes atraves do Supabase Realtime
  useEffect(() => {
    console.log("A iniciar ligação ao Supabase Realtime...");

    const canal = supabase.channel("bop-it", {
      config: {
        private: false,
      },
    });

    canal
      .on(
        "broadcast",
        { event: "button_pressed" },
        (mensagem) => {
          console.log("EVENTO RECEBIDO:", mensagem);

          const dados = mensagem.payload as EventoBotao;
          const numero = Number(dados?.button);

          if (!Number.isInteger(numero) || numero < 1 || numero > 5) {
            console.log("Número de botão inválido:", numero);
            return;
          }

          if (usbLigadaRef.current) {
            console.log("Evento ignorado porque o USB está ligado.");
            return;
          }

          console.log(`Botão ${numero} recebido por Wi-Fi`);

          clicarLedRef.current(numero);
        }
      )
      .subscribe((estado, erro) => {
        console.log("Estado do Supabase Realtime:", estado);

        if (erro) {
          console.error("Erro detalhado do Realtime:", erro);
        }

        if (estado === "SUBSCRIBED") {
          setEstadoRealtime("Supabase Realtime ligado");
        } else if (estado === "CHANNEL_ERROR") {
          setEstadoRealtime("Erro no Supabase Realtime");
        } else if (estado === "TIMED_OUT") {
          setEstadoRealtime("Tempo esgotado na ligação Wi-Fi");
        } else if (estado === "CLOSED") {
          setEstadoRealtime("Supabase Realtime desligado");
        }
      });

    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  // Comunicar com a ESP32 atraves de USB
  async function ligarESP32() {
    try {
      const serial = (navigator as Navigator & {
        serial?: SerialAPI;
      }).serial;

      if (!serial) {
        alert("Utiliza o Google Chrome ou Microsoft Edge para ligar a ESP32.");
        return;
      }

      setEstadoSerial("A aguardar autorização...");

      const port = await serial.requestPort();

      await port.open({ baudRate: 115200 });

      if (!port.readable) {
        throw new Error("Não foi possível abrir a comunicação Serial.");
      }

      usbLigadaRef.current = true;
      setEspLigada(true);
      setEstadoSerial("ESP32 ligada por USB");

      const reader = port.readable.getReader();
      const decoder = new TextDecoder();

      let buffer = "";

      try {
        while (true) {
          const { value, done } = await reader.read();

          if (done) break;

          if (value) {
            buffer += decoder.decode(value, { stream: true });

            const linhas = buffer.split(/\r?\n/);
            buffer = linhas.pop() ?? "";

            for (const linha of linhas) {
              const comando = linha.trim();

              const correspondencia = comando.match(/^B([1-5])$/);

              if (correspondencia) {
                const numero = Number(correspondencia[1]);

                clicarLedRef.current(numero);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();

        usbLigadaRef.current = false;
        setEspLigada(false);
        setEstadoSerial("ESP32 desligada");
      }
    } catch (erro) {
      console.error("Erro na comunicação com a ESP32:", erro);

      usbLigadaRef.current = false;
      setEspLigada(false);
      setEstadoSerial("Erro na ligação à ESP32");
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

  // Repor classificacao inicial
  async function resetarClassificacao() {
    const password = window.prompt(
      "Introduz a password para repor a classificação:"
    );

    if (password === null) return;

    const { data, error } = await supabase.rpc("reset_scores", {
      p_password: password,
    });

    if (error) {
      console.error("Erro ao repor classificação:", error);
      alert("Não foi possível repor a classificação.");
      return;
    }

    if (data !== true) {
      alert("Password incorreta!");
      return;
    }

    const { data: resultados, error: erroLeitura } = await supabase
      .from("scores")
      .select("player, score, avg_reaction_ms, rounds")
      .order("score", { ascending: false })
      .order("avg_reaction_ms", { ascending: true })
      .limit(LIMITE_CLASSIFICACAO);

    if (erroLeitura) {
      console.error("Erro ao atualizar classificação:", erroLeitura);
      alert("Classificação reposta, mas não foi possível atualizar a página.");
      return;
    }

    setClassificacao(
      resultados.map((item) => ({
        nome: item.player,
        pontuacao: item.score,
        tempo: item.avg_reaction_ms,
      }))
    );

    alert("Classificação reposta com sucesso!");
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
          {estadoSerial}
          <br />
          <span className="ponto-verde"></span>
          {estadoRealtime}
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
            <h2>Controlo dos cinco LEDs</h2>
            <p>
              Carrega no LED aceso antes que o tempo termine.
            </p>
          </div>

          <button
            onClick={ligarESP32}
            disabled={espLigada}
          >
            {espLigada ? "ESP32 ligada por USB" : "Ligar ESP32 por USB"}
          </button>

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

            {Array.from({ length: 5 }, (_, index) => {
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
            <span>SUPABASE · TOP 30 GLOBAL</span>
            <h2>Classificação</h2>
            <p>
              Os 30 melhores resultados ficam disponíveis para todos os jogadores.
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