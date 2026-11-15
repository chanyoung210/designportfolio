import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import styles from './ProjectCaseStudy.module.css'

// Port of mood-scroll-test.html. The stage sticks full screen (CSS sticky inside
// the modal's scroller); set 1 plays → HOLD px more scroll → it leaves and set 2
// plays in the same spot → HOLD px more → release. Reverses on the way back up.
const HOLD = 1000 // extra scroll per set (~100px per mouse-wheel notch). Tune here.
const LAST_EXTRA = 300 // the last set (파티) holds this much longer before release

export function HazeMoodSets({ sets, scrollerRef }) {
  const wrapRef = useRef(null)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.registerPlugin(ScrollTrigger)
    const wrap = wrapRef.current
    const scroller = scrollerRef?.current
    const setEls = [...wrap.querySelectorAll(`.${styles.moodSet}`)]
    const defaults = { y: 80, autoAlpha: 0, duration: 0.9, ease: 'power3.out' }

    const tls = setEls.map((set, i) => {
      const tl = gsap.timeline({
        defaults,
        scrollTrigger: { trigger: wrap, scroller, start: `top+=${i * HOLD} top`, toggleActions: 'play none none reverse' },
      })
      if (i > 0) tl.to(setEls[i - 1], { y: -80, autoAlpha: 0, duration: 0.5, ease: 'power2.in' })
      return tl
        .from(set.querySelector(`.${styles.moodSquare}`), {})
        .from(set.querySelector(`.${styles.moodLabel}`), { y: 30 }, '-=0.5')
        .from(set.querySelectorAll(`.${styles.moodCard}`), { stagger: 0.12 }, '-=0.6')
    })

    return () => tls.forEach((tl) => (tl.scrollTrigger?.kill(), tl.revert()))
  }, [scrollerRef])

  return (
    <div ref={wrapRef} className={styles.moodSets} style={{ '--mood-hold': `${HOLD * sets.length + LAST_EXTRA}px` }}>
      <div className={styles.moodSticky}>
        <div className={styles.moodStage}>
          {sets.map((set) => (
            <div key={set.label} className={styles.moodSet}>
              <div className={styles.moodSquare}>
                <img src={set.photo} alt="" loading="lazy" />
                <p className={styles.moodLabel}>
                  {set.label} <i>MOOD</i>
                </p>
              </div>
              <div className={styles.moodCards}>
                {set.cards.map((src, i) =>
                  src ? (
                    <img key={src} className={styles.moodCard} src={src} alt="" loading="lazy" />
                  ) : (
                    <div key={i} className={styles.moodCard} />
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
