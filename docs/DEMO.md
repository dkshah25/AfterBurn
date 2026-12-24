# Launch take · approximately 50 seconds

In the source checkout, docs/demo.webm is the historical 49-second take. This video and receipt.png predate the alpha warning. Workspace fingerprints cannot identify the running build. The capture uses Playwright video, live CLI output excerpts, actual screenshots and the generated local HTML. Timing varies by machine.

With dependencies, Chromium, Git and the build installed, stop any existing server on 4173. Leave demo/pricing.json seeded at zero. Run `node scripts/record.mjs`. It creates a fresh project under .afterburn/launch-*, starts the loopback shop and prints the report and WebM locations. The only pricing edit is in this copy. Inspect the resulting file before sharing. The script never uploads it. Review paths and output for private data before distributing. Alternatively record a standalone browser journey with --video.

| Time | Picture and voiceover |
|---|---|
| 0–5 | “Does this checkout actually give twenty percent off?” |
| 5–10 | “The coupon is accepted. Look at the total. Still a hundred dollars.” |
| 10–18 | “Step five failed. Four steps never ran. Replay that saved UUID.” |
| 18–22 | “Same source, same failure. Now we have a regression check.” |
| 22–28 | “Here’s the demonstration edit. Change the coupon value from zero to twenty.” |
| 28–34 | “Run the original check again. This time the receipt also says eighty dollars.” |
| 34–41 | “Open the offline report. Compare the same step and both source fingerprints.” |
| 41–50 | “See exactly which steps passed, what failed before and what was never tested.” |
