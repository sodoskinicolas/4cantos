#!/bin/sh
# Monta a pasta site/ só com os arquivos do app: é ela que o Render publica (README, testes, leitor e supabase ficam fora do ar).
# Arquivo novo usado pelo index.html entra nesta lista (testes/tela.test.js confere).
set -e
cd "$(dirname "$0")"
rm -rf site
mkdir site
cp index.html visual.css fundo.webp fundo-largo.webp contrato.js pix.js supabase.js manifest.json icon-192.png icon-512.png site/
