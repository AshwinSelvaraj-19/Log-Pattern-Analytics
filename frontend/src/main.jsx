import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import { logoSrc } from './logo.js'

const favicon = document.querySelector('link[rel="icon"]')
if (favicon) favicon.href = logoSrc

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
