// « Mon beau sapin » (air traditionnel, domaine public), arrangé pour célesta, harpe, flûte et cordes.
const Music = (() => {
  const mk = (src, loop) => { const a = new Audio(src); a.preload = 'auto'; a.loop = !!loop; return a };
  const song = mk('noels.mp3', true), sfx = { grelots: mk('grelots.mp3'), chime: mk('chime.mp3') };
  let on = true, armed = false; song.volume = .85; sfx.grelots.volume = .5; sfx.chime.volume = .55;
  const play = a => { try { a.currentTime = 0; a.play()?.catch(() => { }) } catch (e) { } };
  return {
    song,
    start() { if (armed) return; armed = true; song.play()?.catch(() => { armed = false }); for (const a of Object.values(sfx)) { a.muted = true; a.play()?.then(() => { a.pause(); a.muted = false }).catch(() => { a.muted = false }) } },
    toggle() { on = !on; on ? song.play()?.catch(() => { }) : song.pause(); return on },
    pause(p) { p ? song.pause() : on && song.play()?.catch(() => { }) },
    bells() { on && play(sfx.grelots) }, chime() { on && play(sfx.chime) }
  };
})();
