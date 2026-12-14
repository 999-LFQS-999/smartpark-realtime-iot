import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './context/AuthContext.jsx';
import { ParkingProvider } from './context/ParkingContext.jsx';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <ParkingProvider>
        <App />
      </ParkingProvider>
    </AuthProvider>
  </StrictMode>
);
