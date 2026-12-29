# Slender / Backrooms

Jogo de terror em primeira pessoa para navegador, em português. Recupere oito páginas e encontre a saída no Nível 0, na Rodovia 47, na Floresta, na Nevasca ou na Garagem. Na Rodovia 47, procure dinheiro nos veículos, compre e encha o galão e abasteça a viatura. Nos outros mapas, se faltar energia, acione três vezes o quadro antes de sair.

No Nível 0, as três primeiras páginas provocam aparições. A perseguição começa na quarta página. Nos demais mapas, começa na primeira. A menos de seis metros, encare o rosto da figura com o isqueiro aceso e sem obstáculos até completar o círculo de foco. Uma perda breve de mira reduz o progresso aos poucos. Caminhar e correr produzem passadas diferentes. Os passos mudam conforme a superfície, inclusive nos tapetes das duas entradas do mercado, e dão pistas sobre a direção da perseguição, também atrás de você, principalmente com fones estéreo.

A chama ilumina ao redor da mão mesmo quando falta energia. Na dificuldade normal, o isqueiro cheio dura 150 segundos. Cada refil recupera até 40% da capacidade. Apague a chama para guardar o isqueiro e poupar fluido.

As páginas e os refis de fluido mudam de lugar a cada partida. Cada mapa tem mais de vinte pontos possíveis e sorteia oito páginas com um percurso de tamanho parecido. No Nível 0, a primeira página fica sempre na triagem. Em grupo, todos recebem o mesmo sorteio e vale a dificuldade do anfitrião.

Escolha **Fácil**, **Normal** ou **Difícil** no início. A dificuldade muda a velocidade do Slender, o tempo de luz para afastá-lo, o intervalo entre as aparições e a duração do fluido. Em **Opções**, no início ou na pausa, ajuste a sensibilidade, o volume e o brilho. A fuga mais rápida de cada mapa e dificuldade fica guardada neste navegador, só em partidas individuais.

## Jogar localmente

Com Node.js 24 e npm instalados, execute na pasta do repositório:

```sh
npm ci
npm run dev
```

Abra o endereço local mostrado pelo Vite. O navegador precisa oferecer WebGL 2. As fontes, os sons e as texturas são carregados localmente ou gerados pelo jogo.

Para gerar uma versão individual que funciona sem servidor, execute `npm run offline` após instalar as dependências. Abra `dist/Slender-Game.html` em um navegador com WebGL 2. O arquivo contém as fontes, texturas e o áudio. O comando `npm run build` recria a pasta `dist`, então gere o HTML individual por último.

Para testar salas locais, use `npm ci --prefix server` e `node server/rooms.mjs` em outro terminal junto com `npm run dev`. O Vite encaminha as conexões de sala para a porta 5192.

## Controles

| Ação                             | Computador                        |
| -------------------------------- | --------------------------------- |
| Andar                            | W, A, S, D                        |
| Olhar                            | Mouse ou setas esquerda e direita |
| Correr                           | Segurar Shift                     |
| Recolher página ou abrir a saída | E                                 |
| Guardar a página que está na mão | E                                 |
| Acender ou apagar o isqueiro               | F                                 |
| Comprar na loja da Rodovia 47     | Teclas 1 a 4, toque ou direcional do controle |
| Pausar                           | Esc ou P                          |

Se o navegador bloquear a captura do mouse, arraste a cena para olhar ao redor. Em telas sensíveis ao toque, use o controle à esquerda para andar, arraste à direita para olhar e toque no aviso de interação para recolher uma página ou abrir a porta.

Correr gasta fôlego conforme a velocidade atingida. Quando a barra entra no último terço, a corrida perde velocidade. Se ela zerar, você ainda pode caminhar. Após uma breve pausa, o fôlego volta mais rápido em repouso e a corrida fica disponível novamente aos 35%.

A aba **Arquivos** guarda as páginas descobertas neste navegador. Cada nova exploração começa com o contador da partida zerado.

## Desenvolvimento

O cenário é renderizado com Three.js. O mapa e a busca de caminhos estão em `src/level.js`, o sorteio das páginas e refis em `src/sites.js` e as regras de perseguição e dificuldade em `src/rules.js`. As texturas são geradas em `src/world.js`. O modelo e a animação dos seis tentáculos ficam em `src/slender.js`. A lógica de jogo e a interface ficam em `src/main.js`, e o som usa a Web Audio API em `src/audio.js`, com direção, paredes e eco em `src/space.js`.

O movimento usa cannon-es em `src/physics.js`. A simulação roda a 90 passos por segundo, com interpolação da posição para a câmera. A distância percorrida controla os passos no carpete e o balanço da câmera. A preferência de movimento reduzido do sistema desativa esse balanço.

```sh
npm test
npm run build
npm run preview
```

O build para hospedagem estática é gerado em `dist/`.

A renderização agrupa os objetos estáticos por material e setor. Navegadores com `WEBGL_multi_draw` enviam vários setores visíveis em uma chamada. Os demais usam setores maiores. A resolução interna adapta-se à duração dos quadros, entre 70% e 100% da escala inicial, com limite de cerca de 2,07 milhões de pixels. A interface mantém a resolução da tela. O movimento reduzido do sistema desliga também a expansão do campo de visão durante a corrida e a oscilação das luzes.

## Áudio

A respiração de cansaço usa uma gravação de AbuNijmeh após exercício, distribuída sob CC0. O arquivo acompanha o jogo. [Heavy_Breathing.wav no Freesound](https://freesound.org/people/AbuNijmeh/sounds/319103/)

O atendente da Rodovia 47 fala. As falas estão em `src/clerk.js` e servem também de legenda. A leitura é da voz **Microsoft Daniel** (pt-BR) do Windows, tratada em `art/voice.py`: tom mais grave, uma segunda voz por baixo, sussurro e eco invertido. Depois de mudar uma fala, grave de novo no Windows, com o Blender 5.3 instalado:

```sh
node art/voice.mjs
```

O comando grava `src/assets/clerk-voice.mp3` e os tempos em `src/clerkCues.js`.

## Mercado da Rodovia 47

Os produtos, as marcas (inventadas), os preços e a arrumação das prateleiras estão em `src/products.js`. As embalagens, as etiquetas e os cartazes são pintados em `src/packaging.js`, numa única textura. Os itens à venda no balcão ficam em `ITEMS`, em `src/roadside.js`, e têm de custar o mesmo que na prateleira.

## Personagens e objetos no Blender

O Slender, o atendente, os carros, as bombas e a cadeira saem de `art/figures.py`, com o esqueleto e as animações `andar`, `parado`, `ameaca` e `captura`. O rosto, o moletom, o jeans, as mãos e o isqueiro saem de `art/survivor.py`. Para inspecionar as peças em `dist/Sobrevivente.blend`, acrescente `-- --studio` ao comando do sobrevivente. O jogo já inclui o resultado, comprimido em `src/figureData.js` e `src/survivorData.js`. Para gerar de novo, use o Blender 5.3 na raiz do projeto:

```sh
blender -b --factory-startup --python-exit-code 1 -P art/figures.py
blender -b --factory-startup --python-exit-code 1 -P art/survivor.py
npm test
npm run offline
```

O primeiro comando também grava `Slender-Personagens.blend`, para ver as malhas e as animações. Esse arquivo não volta para o jogo: altere `art/slender.py` (corpo e animações) ou `art/props.py` (objetos). O ciclo `andar` percorre 2,24 m, a mesma distância do som dos passos em `src/main.js`.

## Cenários no Blender

O jogo já inclui as malhas em `src/sceneryData.js`. O navegador descompacta apenas as peças usadas pelo mapa atual. A posição das peças vem de `src/sceneryPlan.js`, tanto no jogo quanto no Blender.

Em `Slender-Cenarios.blend`, a cena **Oficina** reúne as peças editáveis. As outras cinco cenas mostram instâncias nas plantas de referência. Selecione uma cena no canto superior direito e pressione Home para enquadrar a planta. Os blocos da planta representam colisões. O jogo acrescenta as demais árvores, o mobiliário, os personagens e a iluminação em tempo de execução.

Para levar alterações manuais ao jogo, mantenha as peças nas coleções originais em **Oficina**, com um material por face e nomes de material em hexadecimal RGB de seis dígitos. Salve com essa cena ativa e exporte a partir da raiz do projeto.

```sh
blender -b Slender-Cenarios.blend --python-exit-code 1 -P art/export_meshes.py
npm test
npm run offline
```

Para reconstruir as malhas e o arquivo editável a partir do código, use Node.js 24 e o Blender 4.3.0 na raiz do projeto. Salve alterações manuais no Blender com outro nome antes de executar a geração.

```sh
node art/layout.mjs > layout.json
blender -b --factory-startup --python-exit-code 1 -P art/scenery.py
npm test
npm run offline
```

A geração também funciona com Python 3.11 e o módulo `bpy==4.3.0`, como no fluxo de validação. Para manter mudanças na próxima geração, altere `art/scenery.py`. A escala é de um metro por unidade. O exportador converte Z vertical do Blender para Y vertical no jogo e guarda uma paleta por modelo.
