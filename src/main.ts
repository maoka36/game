import './ui/style.css';
import { App } from './ui/app';

const app = new App(document.getElementById('app')!);
document.getElementById('loading')?.remove();
if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = app; // 仅供自动化测试
