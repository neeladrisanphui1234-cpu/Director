name: FB 2D Reels Draft Worker

on:
  schedule:
    - cron: "30 0 * * *"
  workflow_dispatch:
    inputs:
      topic:
        description: "Optional Bengal history topic (blank = auto-rotate)"
        required: false
        default: ""
      duration:
        description: "Duration in seconds"
        required: false
        default: "30"
      voice:
        description: "Bengali neural voice"
        required: false
        default: "bn-IN-BashkarNeural"

permissions:
  contents: write

jobs:
  draft_and_vo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ai-studio
          persist-credentials: true

      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"

      - name: Install edge-tts
        run: pip install --quiet edge-tts

      - name: Generate v3.1 Bengal story JSON + Bengali VO MP3
        env:
          INFERWAY_API_KEY: ${{ secrets.INFERWAY_API_KEY }}
          MALIBU_API_KEY: ${{ secrets.MALIBU_API_KEY }}
          REEL_TOPIC: ${{ github.event.inputs.topic || '' }}
          REEL_DURATION: ${{ github.event.inputs.duration || '30' }}
          BN_VOICE: ${{ github.event.inputs.voice || 'bn-IN-BashkarNeural' }}
        run: python3 scripts/fb_2d_worker.py

      - name: Commit draft JSON + Bengali MP3 to ai-studio
        run: |
          git config user.name "director-2d-bot"
          git config user.email "director-2d-bot@users.noreply.github.com"
          git add 2d-drafts/
          git diff --cached --quiet || git commit -m "chore(2d-drafts): daily Bengal story + bn-IN voiceover"
          git push origin HEAD:ai-studio
