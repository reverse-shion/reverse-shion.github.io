document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('[data-summon-root]');
  if (!root) return;

  const cardWrap = root.querySelector('[data-summon-card]');
  const card = cardWrap?.querySelector('.tb-arcana-card');
  const status =
    root.querySelector('[data-summon-status]') ||
    root.querySelector('.tb-summon-status');
  const pameraImage = root.querySelector('[data-pamera-image]');

  const name = root.querySelector('[data-summon-name]');
  const front = card?.querySelector('.tb-arcana-face--front');

  if (!card || !status || !pameraImage || !name || !front) {
    console.warn('[TAROT BREAKER] Pamera summon: required elements are missing.');
    return;
  }

  const PAMERA_MEMBERS = [
    {
      key: 'fool',
      name: '愚者',
      image: './img/pamera/cards/pamera-fool.webp',
      url: './projects/pamera.html'
    },
    {
      key: 'magician',
      name: '魔術師',
      image: './img/pamera/cards/pamera-magician.webp',
      url: './projects/pamera.html'
    },
    {
      key: 'high-priestess',
      name: '女教皇',
      image: './img/pamera/cards/pamera-high-priestess.webp',
      url: './projects/pamera.html'
    },
    {
      key: 'empress',
      name: '女帝',
      image: './img/pamera/cards/pamera-empress.webp',
      url: './projects/pamera.html'
    },
    {
      key: 'emperor',
      name: '皇帝',
      image: './img/pamera/cards/pamera-emperor.webp',
      url: './projects/pamera.html'
    }
  ];

  const MESSAGES = {
    idle: '待機中：カードに触れると、Pameraとの接続が始まります。',
    revealed: '接続完了：もう一度カードに触れると、裏に戻して引き直せます。'
  };
  const IMAGE_TIMEOUT_MS = 10000;
  const MOTION_TIMEOUT_MARGIN_MS = 100;

  let state = 'idle';
  let lastMember = null;
  let operation = null;

  function setState(next) {
    state = next;
    root.dataset.state = next;
    card.dataset.phase = next;
    card.dataset.flip = String(next === 'revealing' || next === 'revealed');
    if (next === 'idle' || next === 'revealed') {
      card.removeAttribute('aria-disabled');
    } else {
      card.setAttribute('aria-disabled', 'true');
    }
  }

  function clearResult() {
    name.textContent = '';
    status.textContent = MESSAGES.idle;
  }

  function resetToIdle() {
    setState('idle');
    pameraImage.removeAttribute('src');
    clearResult();
  }

  async function withDeadline(promise, signal, duration, onTimeout) {
    let timer;
    let abort;
    try {
      await Promise.race([
        promise,
        new Promise((resolve, reject) => {
          abort = () => reject(signal.reason);
          signal.addEventListener('abort', abort, { once: true });
          timer = window.setTimeout(() => {
            if (onTimeout) reject(onTimeout);
            else resolve();
          }, duration);
        })
      ]);
      signal.throwIfAborted();
    } finally {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  }

  async function flip(next, signal) {
    // Commit the current face style before changing it so a transition can start.
    getComputedStyle(front).opacity;
    setState(next);
    getComputedStyle(front).opacity;

    const animations = [
      ...front.getAnimations().filter(animation => animation.transitionProperty === 'opacity'),
      ...card.getAnimations().filter(animation => animation.animationName === 'tb-summon-burst')
    ];
    if (!animations.length) return;
    const duration = Math.max(...animations.map(animation => animation.effect.getComputedTiming().endTime));
    await withDeadline(
      Promise.all(animations.map(animation => animation.finished)),
      signal,
      duration + MOTION_TIMEOUT_MARGIN_MS
    );
  }

  async function onCardAction() {
    if (operation || (state !== 'idle' && state !== 'revealed')) return;
    const currentOperation = new AbortController();
    const { signal } = currentOperation;
    operation = currentOperation;

    try {
      if (state === 'revealed') {
        clearResult();
        await flip('resetting', signal);
        signal.throwIfAborted();
        resetToIdle();
        return;
      }

      setState('loading');
      const candidates = PAMERA_MEMBERS.filter(member => member !== lastMember);
      const member = candidates[Math.floor(Math.random() * candidates.length)];
      pameraImage.src = member.image;
      await withDeadline(
        pameraImage.decode(),
        signal,
        IMAGE_TIMEOUT_MS,
        new Error(`Image loading timed out: ${member.image}`)
      );

      await flip('revealing', signal);
      signal.throwIfAborted();
      pameraImage.alt = `Pamera ${member.name}`;
      name.textContent = member.name;
      status.textContent = MESSAGES.revealed;
      lastMember = member;
      setState('revealed');
    } catch (error) {
      if (!signal.aborted) {
        console.warn('[TAROT BREAKER] Pamera summon: could not complete the action.', error);
        resetToIdle();
      }
    } finally {
      if (operation === currentOperation) operation = null;
    }
  }

  function abortPendingAction() {
    if (!operation) return;
    operation.abort();
    operation = null;
    resetToIdle();
  }

  resetToIdle();
  card.addEventListener('click', onCardAction);
  card.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && (event.repeat || operation)) {
      event.preventDefault();
    }
  });
  window.addEventListener('pagehide', abortPendingAction);
  window.addEventListener('pageshow', event => {
    if (event.persisted) abortPendingAction();
  });
});
