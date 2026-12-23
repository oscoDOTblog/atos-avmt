// Keep the original single-file motion export available for offline review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { previews } from '../gallery/pack.mjs'

mkdirSync('artifacts', {recursive: true})
writeFileSync(process.argv[2] || 'artifacts/AVMT-Motion.html', previews('motion').get('gallery/AVMT-Motion.html'))
