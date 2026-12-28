import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Cross-browser fallback for browsers without native CSS `field-sizing: content`
if (typeof window !== 'undefined' && (!window.CSS || !window.CSS.supports?.('field-sizing', 'content'))) {
  const fit = (ta: HTMLTextAreaElement) => {
    if (ta.classList.contains('xfaTextfield')) return;
    ta.style.height = 'auto';
    if (ta.scrollHeight > 0) {
      ta.style.height = `${ta.scrollHeight + 2}px`;
    }
  };
  const fitAll = () => {
    document.querySelectorAll<HTMLTextAreaElement>('textarea:not(.xfaTextfield)').forEach(fit);
  };
  document.addEventListener('input', (e) => {
    if (e.target instanceof HTMLTextAreaElement) fit(e.target);
  });
  window.addEventListener('resize', fitAll);
  const observer = new MutationObserver(() => requestAnimationFrame(fitAll));
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
