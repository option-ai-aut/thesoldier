import { useTheme } from '../ThemeContext';
import './ThemeToggle.css';

export default function ThemeToggle() {
  const { theme, toggle, isDark } = useTheme();

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      title={isDark ? 'Hell modus' : 'Dunkel modus'}
      aria-label={isDark ? 'Zu hell modus wechseln' : 'Zu dunkel modus wechseln'}
    >
      <span className="theme-toggle-track">
        <span className="theme-toggle-thumb" data-dark={isDark} />
        <span className="theme-toggle-icon sun" aria-hidden>☀</span>
        <span className="theme-toggle-icon moon" aria-hidden>☽</span>
      </span>
    </button>
  );
}
