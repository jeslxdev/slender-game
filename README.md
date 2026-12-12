# Slender / Backrooms

Jogo de terror em primeira pessoa para navegador, em português. Explore o Nível 0, recolha as oito páginas espalhadas pelos corredores e volte à porta de serviço perto do ponto inicial. O Slender Man começa a perseguir você depois da primeira coleta. Manter a lanterna apontada para o rosto dele por um instante faz a figura recuar.

O labirinto tem três áreas reconhecíveis: o escritório de papel de parede amarelo, o arquivo de gavetas metálicas e a manutenção com tubulações no teto. Depois da quinta página, o Slender pode reaparecer a uma distância menor pelos corredores.

## Jogar localmente

Com Node.js 24 e npm instalados, execute na pasta do repositório:

```sh
npm ci
npm run dev
```

Abra o endereço local mostrado pelo Vite. O navegador precisa oferecer WebGL 2. As fontes, os sons e as texturas são carregados localmente ou gerados pelo jogo.

## Controles

| Ação                             | Computador                        |
| -------------------------------- | --------------------------------- |
| Andar                            | W, A, S, D                        |
| Olhar                            | Mouse ou setas esquerda e direita |
| Correr                           | Segurar Shift                     |
| Recolher página ou abrir a saída | E                                 |
| Alternar lanterna                | F                                 |
| Pausar                           | Esc ou P                          |

Se o navegador bloquear a captura do mouse, arraste a cena para olhar ao redor. Em telas sensíveis ao toque, use o controle à esquerda para andar, arraste à direita para olhar e toque no aviso de interação para recolher uma página ou abrir a porta.

Correr gasta fôlego conforme a velocidade atingida. Quando a barra entra no último terço, a corrida perde velocidade. Se ela zerar, você ainda pode caminhar. Após uma breve pausa, o fôlego volta mais rápido em repouso e a corrida fica disponível novamente aos 35%.

A aba **Arquivos** guarda as páginas descobertas neste navegador. Cada nova exploração começa com o contador da partida zerado.

## Desenvolvimento

O cenário é renderizado com Three.js. O mapa, os pontos de coleta e a busca de caminhos estão em `src/level.js`. As texturas são geradas em `src/world.js`. O modelo e a animação dos seis tentáculos ficam em `src/slender.js`. A lógica de jogo e a interface ficam em `src/main.js`, e o som usa a Web Audio API em `src/audio.js`.

O movimento usa cannon-es em `src/physics.js`. A simulação roda a 90 passos por segundo, com interpolação da posição para a câmera. A distância percorrida controla os passos no carpete e o balanço da câmera. A preferência de movimento reduzido do sistema desativa esse balanço.

```sh
npm test
npm run build
npm run preview
```

O build para hospedagem estática é gerado em `dist/`.

## Áudio

A respiração de cansaço usa uma gravação de AbuNijmeh após exercício, distribuída sob CC0. O arquivo acompanha o jogo. [Heavy_Breathing.wav no Freesound](https://freesound.org/people/AbuNijmeh/sounds/319103/)
