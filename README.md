# 🚀 Inglês Rápido — Vocabulário de Programação

App web para aprender inglês de forma rápida, com foco em **vocabulário de programação**, usando técnicas de estudo com evidência científica.

## ✨ O que tem
- **213 termos** em chunks reais de código, com emoji, pronúncia e explicação aprofundada
- **8 módulos**: Inglês geral, Reuniões & E-mail, Git, Debug, Web & Deploy, Dados & Lógica, Code Review, Documentação
- **7 modos de estudo** (intercalados): Flashcard, Quiz, Digitar, Completar, Construir a frase, Escrever a frase, Ouvir
- **Repetição espaçada (SRS, algoritmo SM-2)** — revisa cada termo no momento certo de esquecer
- **Pronúncia em áudio** (voz nativa do navegador) + pronúncia escrita à brasileira
- Progresso salvo no navegador (localStorage), funciona **offline**
- Instalável no celular (PWA — "adicionar à tela inicial")

## 🧪 Métodos usados (a ciência)
Repetição espaçada · Recordação ativa · Intercalação · Dupla codificação · Pronúncia/shadowing · Input em contexto · Princípio da frequência (80/20).

## ▶️ Rodar localmente
Basta abrir o `index.html` no navegador. Ou servir com qualquer servidor estático:

```bash
python -m http.server 5500
# abre http://localhost:5500
```

## 🌐 Publicar no GitHub Pages
1. Crie um repositório e suba estes arquivos.
2. No GitHub: **Settings → Pages → Branch: main / (root) → Save**.
3. Acesse em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Por ser 100% estático (HTML/CSS/JS, sem build), funciona direto no GitHub Pages.

## 📁 Estrutura
```
index.html            ← app
manifest.json         ← PWA (instalar no celular)
assets/
  css/styles.css      ← visual
  js/data.js          ← conteúdo (vocabulário)
  js/audio.js         ← pronúncia por voz
  js/srs.js           ← motor de repetição espaçada
  js/app.js           ← interface e modos de estudo
```
