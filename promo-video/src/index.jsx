import React from 'react'
import { Composition, registerRoot } from 'remotion'
import { Promo, DURATION } from './Promo.jsx'

registerRoot(() => (
  <Composition id="Promo" component={Promo} durationInFrames={DURATION} fps={30} width={1920} height={1080} />
))
