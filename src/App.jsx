import React, { useState } from 'react';
import ShiftSelect from './components/ShiftSelect';
import CabSimulator from './components/CabSimulator';

export default function App() {
  const [activeShift, setActiveShift] = useState(null);

  if (activeShift) {
    return (
      <CabSimulator
        shift={activeShift}
        onExitShift={() => setActiveShift(null)}
      />
    );
  }

  return <ShiftSelect onStartShift={(shift) => setActiveShift(shift)} />;
}
