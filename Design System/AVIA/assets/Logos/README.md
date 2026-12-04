# Logos

Marcas vetoriais da AVIA, extraídas do guia de identidade. **Copie os arquivos; não redesenhe nem reaproxime o monograma.** O "A" estrutural com a travessa angulada (eixo de 12° para frente) é a assinatura da marca — a travessa nunca muda de ângulo, de proporção ou de cor.

Cada SVG tem tintas fixas, porque uma marca de duas cores não pode herdar `currentColor`. Escolha o arquivo pelo fundo:

| Arquivo | Tintas | Use em |
| --- | --- | --- |
| `avia-mark.svg` | "A" `#F8F9FA`, travessa `#FF5A1F` | Marca solta sobre fundo escuro (`obsidian`, `surface` no tema escuro). Sem fundo próprio. |
| `avia-mark-ink.svg` | "A" `#121417`, travessa `#FF5A1F` | Marca solta sobre fundo claro (`surface`, `surface-container-low` no tema claro). |
| `avia-mark-tile.svg` | Placa `#121417` raio 8, "A" `#F8F9FA` | Lockup compacto de cabeçalho: a placa obsidiana que aparece nas barras de navegação do app. Já traz o próprio fundo. |
| `avia-app-icon.svg` | Fundo `#121417`, "A" `#F8F9FA`, travessa `#FF5A1F` | Ícone de app primário, 96×96 com raio 22 (squircle). Testado até 24px. |
| `avia-app-icon-alt.svg` | Fundo `#FF5A1F`, "A" `#121417`, travessa `#F8F9FA` | Ícone alternativo para home screens escuras ou destaque na loja. |
| `avia-wordmark.svg` | Letras `#F8F9FA`, travessas `#FF5A1F` e `#00A878` | Logotipo sobre fundo escuro — splash, onboarding, rodapés obsidianos. |
| `avia-wordmark-ink.svg` | Letras `#121417`, travessas `#FF5A1F` e `#00A878` | Inverso do logotipo para fundo claro. Derivado do arquivo acima trocando só a tinta das letras; as duas travessas coloridas são idênticas ao original. |

## Regras

- Área de respiro mínima: a altura do contraforte do "A" (¼ da altura da marca) em todos os lados — na prática, `gutter-md` ao redor da placa de 36–40px usada nos cabeçalhos.
- Tamanho mínimo: marca 20px, placa 32px, logotipo 88px de largura. Abaixo disso a travessa fecha.
- O ícone de app sai sempre do arquivo `avia-app-icon.svg`; não recorte o monograma de outro lockup nem troque o raio do squircle.
- Nunca aplique sombra, gradiente, contorno ou rotação. Nunca recolora a travessa com `emerald` no monograma — o verde aparece só no segundo "A" do logotipo.
- Sobre foto, use `avia-wordmark.svg` apenas com véu obsidiano a 50% ou mais por baixo (é o que o app faz nos cartões de categoria).
