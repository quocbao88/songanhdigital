import {useEffect, useState} from 'react';

let push: (m: string) => void = () => {};
export const toast = (m: string) => push(m);

export function Toaster() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: number | undefined;
    push = (m) => {
      setMsg(m);
      window.clearTimeout(t);
      t = window.setTimeout(() => setMsg(''), 2600);
    };
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="toast" role="status" aria-live="polite">
      {msg && <span>{msg}</span>}
    </div>
  );
}
