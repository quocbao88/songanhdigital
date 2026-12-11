import {Learn} from './learn/Learn';

export default function App() {
  return (
    <div className="shell learn-site">
      <header className="top">
        <div className="top-inner">
          <div className="top-title">
            <span className="hello">Học tiếng Anh</span>
            <span className="brand">Song Anh</span>
          </div>
        </div>
      </header>
      <main className="page">
        <Learn />
      </main>
    </div>
  );
}
