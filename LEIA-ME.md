# Dados das cartas para o motor

Branch só de dados: **não juntar** com a main nem com as branches de trabalho.

`cartas.json.gz`: as 33.443 cartas válidas em algum formato oficial, do arquivo "Oracle Cards" do Scryfall de 30/12/2026, só com os campos que o motor usa. Lista JSON, uma carta por linha: serve a `rules-coverage.ts`, `card-gaps.ts`, `read-card.ts` e `fuzz-duels.ts`.
