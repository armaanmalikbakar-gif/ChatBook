import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('ChatBook render error:', error);
  }

  render() {
    if (this.state.failed) {
      return (
        <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,background:'#151517',color:'#f5f3f4',fontFamily:'Arial,sans-serif'}}>
          <section style={{width:'min(390px,100%)',padding:28,textAlign:'center',background:'#1d1d21',border:'1px solid #393238',borderRadius:18}}>
            <div style={{fontSize:30,fontWeight:800}}>C<span style={{color:'#df414b'}}>.</span></div>
            <h1 style={{fontSize:22}}>ChatBook needs to restart</h1>
            <p style={{color:'#aaa4ad',fontSize:13,lineHeight:1.6}}>Something stopped this page from opening correctly. Please reload ChatBook.</p>
            <button onClick={() => window.location.reload()} style={{padding:'12px 20px',border:0,borderRadius:9,background:'#d9434c',color:'#fff',fontWeight:700}}>Reload ChatBook</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const bootScreen = document.getElementById('boot-screen');
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>,
);
if (bootScreen) bootScreen.remove();
