import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import ShiftSelect from './components/ShiftSelect';
import CabSimulator from './components/CabSimulator';

export default function App() {
  const [activeShift, setActiveShift] = useState(null);

  return (
    <ThemeProvider>
      {activeShift ? (
        <CabSimulator
          shift={activeShift}
          onExitShift={() => setActiveShift(null)}
        />
      ) : (
        <ShiftSelect onStartShift={(shift) => setActiveShift(shift)} />
      )}
    </ThemeProvider>
  );
}
