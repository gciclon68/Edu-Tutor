import React, { useState, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export const PhasorSim: React.FC = () => {
  const [circuitType, setCircuitType] = useState<'SERIES' | 'PARALLEL'>('SERIES');
  const [resistance, setResistance] = useState(100);
  const [inductance, setInductance] = useState(50); // mH
  const [capacitance, setCapacitance] = useState(100); // uF
  const [frequency, setFrequency] = useState(60); // Hz
  const [voltageAmp, setVoltageAmp] = useState(10); // Volts peak

  const data = useMemo(() => {
    const w = 2 * Math.PI * frequency;
    const L = inductance * 1e-3;
    const C = capacitance * 1e-6;
    
    const XL = w * L;
    const XC = 1 / (w * C);
    
    let Z_mag = 0;
    let Z_phase = 0; // Phase of Impedance (Angle of Z)
    let I_total_mag = 0;
    let I_total_phase = 0; // Relative to Voltage Source Phase
    
    // Vectors to Draw (Magnitude and Angle in Radians)
    // We will establish a Reference Phase at 0.
    // SERIES: Current I is Reference (0 rad).
    // PARALLEL: Voltage V is Reference (0 rad).
    
    let vec_Vsource = { mag: 0, ang: 0 };
    let vec_Itotal = { mag: 0, ang: 0 };
    let vec_VR = { mag: 0, ang: 0 };
    let vec_VL = { mag: 0, ang: 0 };
    let vec_VC = { mag: 0, ang: 0 };
    let vec_IR = { mag: 0, ang: 0 };
    let vec_IL = { mag: 0, ang: 0 };
    let vec_IC = { mag: 0, ang: 0 };

    // Impedance/Admittance Triangle vectors
    let z_vec_R = { mag: 0, ang: 0 }; // Or G
    let z_vec_X = { mag: 0, ang: 0 }; // Or B
    let z_vec_Total = { mag: 0, ang: 0 };

    if (circuitType === 'SERIES') {
        // Z = R + j(XL - XC)
        const X = XL - XC;
        Z_mag = Math.sqrt(resistance * resistance + X * X);
        Z_phase = Math.atan2(X, resistance);

        // Current Reference: I = I_peak < 0
        // V_source = I * Z = I * Z_mag < Z_phase
        // We set V_source magnitude from slider. 
        // So I_mag = V_slider / Z_mag.
        I_total_mag = voltageAmp / Z_mag;
        I_total_phase = 0; // Reference

        vec_Itotal = { mag: I_total_mag, ang: 0 };
        // V_source leads I by Z_phase
        vec_Vsource = { mag: voltageAmp, ang: Z_phase };

        // Components (Voltages)
        vec_VR = { mag: I_total_mag * resistance, ang: 0 };
        vec_VL = { mag: I_total_mag * XL, ang: Math.PI/2 };
        vec_VC = { mag: I_total_mag * XC, ang: -Math.PI/2 };

        // Impedance Triangle (Z plane)
        z_vec_R = { mag: resistance, ang: 0 };
        z_vec_X = { mag: Math.abs(X), ang: X >= 0 ? Math.PI/2 : -Math.PI/2 };
        z_vec_Total = { mag: Z_mag, ang: Z_phase };

    } else {
        // PARALLEL
        // Y = 1/R + j(1/XC - 1/XL) = G + j(BC - BL)
        // Note: I_C leads V (+90), I_L lags V (-90).
        // Susceptance B = BC - BL = 1/XC - 1/XL
        const G = 1/resistance;
        const BC = 1/XC;
        const BL = 1/XL;
        const B_net = BC - BL;
        const Y_mag = Math.sqrt(G*G + B_net*B_net);
        const Y_phase = Math.atan2(B_net, G); // Angle of Y

        Z_mag = 1 / Y_mag;
        Z_phase = -Y_phase; // Angle of Z is opposite to Angle of Y

        // Voltage Reference: V = V_peak < 0
        vec_Vsource = { mag: voltageAmp, ang: 0 };
        
        // I_total = V * Y. Mag = V * Y_mag. Angle = Y_phase.
        I_total_mag = voltageAmp * Y_mag;
        I_total_phase = Y_phase;

        vec_Itotal = { mag: I_total_mag, ang: I_total_phase };

        // Components (Currents)
        vec_IR = { mag: voltageAmp / resistance, ang: 0 };
        vec_IC = { mag: voltageAmp / XC, ang: Math.PI/2 }; // Current leads V in cap
        vec_IL = { mag: voltageAmp / XL, ang: -Math.PI/2 }; // Current lags V in ind

        // Impedance/Admittance Triangle (Y plane usually for parallel, but user asked for Z phasor)
        // Plotting Z for parallel is singular component wise. Let's plot Y (Admittance) for parallel as it sums nicely.
        // Or plot Z total vector alone.
        // Let's plot Admittance Y vectors because they sum like the phasors. 
        // Showing G, B, Y.
        z_vec_R = { mag: G * 1000, ang: 0 }; // Scale for visibility? Normalized later
        z_vec_X = { mag: Math.abs(B_net) * 1000, ang: B_net >= 0 ? Math.PI/2 : -Math.PI/2 };
        z_vec_Total = { mag: Y_mag * 1000, ang: Y_phase };
    }

    const phiDeg = (Z_phase * 180) / Math.PI;

    // Generate waveform data
    const points = [];
    const periods = 2;
    const totalTime = periods / frequency;
    const steps = 100;
    
    // Waveform Phase shifts relative to t=0
    // In our sim, we fix Reference vector at 0 rad.
    // If Series: I is ref (sin(wt)). V is sin(wt + phi).
    // If Parallel: V is ref (sin(wt)). I is sin(wt - phi_z) = sin(wt + phi_y).
    
    for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * totalTime;
        const wt = w * t;
        let v_val = 0;
        let i_val = 0;

        if (circuitType === 'SERIES') {
            i_val = I_total_mag * Math.sin(wt);
            v_val = voltageAmp * Math.sin(wt + Z_phase);
        } else {
            v_val = voltageAmp * Math.sin(wt);
            i_val = I_total_mag * Math.sin(wt - Z_phase); // I leads V if capacitive (Z_phase < 0)
        }
        
        points.push({
            t: t,
            v: v_val,
            i: i_val,
            i_scaled: i_val * (voltageAmp / (I_total_mag || 1)) 
        });
    }

    return { 
        Z_mag, Z_phase, phiDeg, I_total_mag, I_total_phase, 
        XL, XC, 
        vec_Vsource, vec_Itotal,
        vec_VR, vec_VL, vec_VC,
        vec_IR, vec_IL, vec_IC,
        z_vec_R, z_vec_X, z_vec_Total,
        waveforms: points 
    };
  }, [resistance, inductance, capacitance, frequency, voltageAmp, circuitType]);

  // --- RENDERING HELPERS ---
  const width = 800;
  const height = 500;
  const cx = width / 2;
  const cy = height / 2;
  
  // Identify active vectors for autoscaling
  const activeMagnitudes = [data.vec_Vsource.mag]; // Always show V
  if (circuitType === 'SERIES') {
      activeMagnitudes.push(data.vec_VR.mag, data.vec_VL.mag, data.vec_VC.mag);
  } else {
      activeMagnitudes.push(data.vec_IR.mag, data.vec_IL.mag, data.vec_IC.mag, data.vec_Itotal.mag);
  }
  const maxVal = Math.max(...activeMagnitudes) || 1;
  const scale = (Math.min(width, height) / 2 - 80) / maxVal; // Slightly more padding

  // Function to get coords
  const getCoords = (vec: {mag: number, ang: number}, customScale?: number) => ({
      x: cx + vec.mag * (customScale || scale) * Math.cos(vec.ang),
      y: cy - vec.mag * (customScale || scale) * Math.sin(vec.ang)
  });

  // Current Vector Visual Scaling
  const maxI = Math.max(data.vec_Itotal.mag, data.vec_IL.mag, data.vec_IC.mag) || 1;
  const iScale = circuitType === 'PARALLEL' ? ((Math.min(width, height)/2 - 80) / maxI) : scale * (maxVal / data.I_total_mag); 
  
  const vSourceCoords = getCoords(data.vec_Vsource, scale);
  const iTotalCoords = getCoords(data.vec_Itotal, iScale);

  // Components
  const vrCoords = getCoords(data.vec_VR, scale);
  const vlCoords = getCoords(data.vec_VL, scale);
  const vcCoords = getCoords(data.vec_VC, scale);

  const irCoords = getCoords(data.vec_IR, iScale);
  const ilCoords = getCoords(data.vec_IL, iScale);
  const icCoords = getCoords(data.vec_IC, iScale);

  // Voltage Triangle Points for Series
  // Origin -> VR -> (VR + VL) -> (VR + VL + VC) == Vsource
  // Actually, visual triangle is usually VR + (VL-VC).
  // Point A: Tip of VR.
  // Point B: Tip of VR + Vector (VL - VC).
  // Vector (VL - VC) is vertical.
  // B should land exactly on Vsource tip.
  const triangleA = vrCoords;
  const triangleB = vSourceCoords; // Since Vsource = VR + (VL+VC) vectors


  // --- AXIS TICKS GENERATION ---
  const ticks = [];
  const numTicks = 6;
  const tickStepVal = maxVal / 4; 
  // We want nice round numbers if possible, but for dynamic sim, step val is fine.
  for(let i=1; i<=numTicks; i++) {
     const val = tickStepVal * i;
     const pxDist = val * scale;
     if(pxDist > width/2 - 20) break;
     
     // Positive X
     ticks.push({ x: cx + pxDist, y: cy, label: val.toFixed(1) });
     // Negative X
     ticks.push({ x: cx - pxDist, y: cy, label: (-val).toFixed(1) });
     // Positive Y (SVG y is flipped, so y is cy - px)
     ticks.push({ x: cx, y: cy - pxDist, label: val.toFixed(1) });
     // Negative Y
     ticks.push({ x: cx, y: cy + pxDist, label: (-val).toFixed(1) });
  }


  // Small Impedance Triangle Rendering
  const zSize = 120;
  const zCenter = { x: zSize/2, y: zSize/2 + 20 };
  const zMax = data.z_vec_Total.mag || 1;
  const zScale = (zSize / 2 - 10) / zMax;
  
  const getZCoords = (vec: {mag: number, ang: number}) => ({
      x: zCenter.x + vec.mag * zScale * Math.cos(vec.ang),
      y: zCenter.y - vec.mag * zScale * Math.sin(vec.ang)
  });
  const zTotalC = getZCoords(data.z_vec_Total);
  const zRC = getZCoords(data.z_vec_R);
  // Z_X starts from tip of R
  const zXC_Tip = {
      x: zRC.x + data.z_vec_X.mag * zScale * Math.cos(data.z_vec_X.ang),
      y: zRC.y - data.z_vec_X.mag * zScale * Math.sin(data.z_vec_X.ang)
  };


  return (
    <div className="relative w-full h-full flex flex-col bg-slate-950 overflow-hidden">
      
      {/* 1. Main Phasor Display */}
      <div className="flex-grow relative">
        <div className="absolute top-4 right-4 z-10 bg-slate-900/80 p-2 rounded-lg border border-slate-700">
           <div className="flex gap-2">
             <button 
               onClick={() => setCircuitType('SERIES')}
               className={`px-3 py-1 rounded text-xs font-bold ${circuitType === 'SERIES' ? 'bg-science-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
             >
               SERIES (RLC)
             </button>
             <button 
               onClick={() => setCircuitType('PARALLEL')}
               className={`px-3 py-1 rounded text-xs font-bold ${circuitType === 'PARALLEL' ? 'bg-science-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
             >
               PARALLEL (RLC)
             </button>
           </div>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
            <defs>
                <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L6,3 z" fill="currentColor" />
                </marker>
                <marker id="arrow-bold" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L6,3 z" fill="currentColor" />
                </marker>
            </defs>
            
            {/* Grid Circles */}
            <circle cx={cx} cy={cy} r={scale * voltageAmp} fill="none" stroke="#1e293b" strokeDasharray="4 4" />
            <line x1={cx} y1={0} x2={cx} y2={height} stroke="#1e293b" />
            <line x1={0} y1={cy} x2={width} y2={cy} stroke="#1e293b" />

            {/* Axis Ticks */}
            {ticks.map((t, i) => (
                <g key={i} className="text-slate-600">
                    <line x1={t.x === cx ? cx - 3 : t.x} y1={t.y === cy ? cy - 3 : t.y} x2={t.x === cx ? cx + 3 : t.x} y2={t.y === cy ? cy + 3 : t.y} stroke="currentColor" />
                    <text x={t.x === cx ? cx + 5 : t.x} y={t.y === cy ? cy - 5 : t.y + 10} fill="currentColor" fontSize="8" textAnchor="middle">{t.label}</text>
                </g>
            ))}

            {/* --- SERIES MODE VECTORS --- */}
            {circuitType === 'SERIES' && (
                <>
                    {/* Voltage Triangle Construction (Path from VR tip to Vsource tip) */}
                    <g className="text-yellow-400 opacity-60">
                        <line x1={triangleA.x} y1={triangleA.y} x2={triangleB.x} y2={triangleB.y} stroke="currentColor" strokeWidth="1" strokeDasharray="4 2" />
                        <text x={(triangleA.x + triangleB.x)/2 + 5} y={(triangleA.y + triangleB.y)/2} fill="currentColor" fontSize="9">VX (VL+VC)</text>
                    </g>

                    {/* Components V_R (BOLDER with Arrow) */}
                    <g className="text-science-500">
                        <line x1={cx} y1={cy} x2={vrCoords.x} y2={vrCoords.y} stroke="currentColor" strokeWidth="4" markerEnd="url(#arrow-bold)" />
                        <text x={vrCoords.x} y={vrCoords.y+15} fill="currentColor" fontSize="11" fontWeight="bold">VR ({data.vec_VR.mag.toFixed(1)}V)</text>
                    </g>

                    <g className="text-red-500 opacity-60">
                        <line x1={cx} y1={cy} x2={vlCoords.x} y2={vlCoords.y} stroke="currentColor" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={vlCoords.x} y={vlCoords.y-5} fill="currentColor" fontSize="10">VL</text>
                    </g>
                    <g className="text-green-500 opacity-60">
                        <line x1={cx} y1={cy} x2={vcCoords.x} y2={vcCoords.y} stroke="currentColor" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={vcCoords.x} y={vcCoords.y+15} fill="currentColor" fontSize="10">VC</text>
                    </g>

                    {/* Main V_source (Sum) */}
                    <g className="text-white">
                        <line x1={cx} y1={cy} x2={vSourceCoords.x} y2={vSourceCoords.y} stroke="currentColor" strokeWidth="3" markerEnd="url(#arrow)" />
                        <text x={vSourceCoords.x + 10} y={vSourceCoords.y} fill="currentColor" fontSize="12" fontWeight="bold">
                            V_src ({data.vec_Vsource.mag.toFixed(1)}V, {((data.vec_Vsource.ang * 180)/Math.PI).toFixed(0)}°)
                        </text>
                    </g>

                    {/* Current I (Reference) */}
                    <g className="text-neon-purple">
                        <line x1={cx} y1={cy} x2={iTotalCoords.x} y2={iTotalCoords.y} stroke="currentColor" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#arrow)" />
                        <text x={iTotalCoords.x + 10} y={iTotalCoords.y + 15} fill="currentColor" fontSize="12" fontWeight="bold">I_ref</text>
                    </g>
                </>
            )}

            {/* --- PARALLEL MODE VECTORS --- */}
            {circuitType === 'PARALLEL' && (
                <>
                     {/* Components I_R, I_L, I_C */}
                    <g className="text-science-500 opacity-50">
                        <line x1={cx} y1={cy} x2={irCoords.x} y2={irCoords.y} stroke="currentColor" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={irCoords.x} y={irCoords.y+15} fill="currentColor" fontSize="10">IR</text>
                    </g>
                    <g className="text-red-500 opacity-50">
                        <line x1={cx} y1={cy} x2={ilCoords.x} y2={ilCoords.y} stroke="currentColor" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={ilCoords.x} y={ilCoords.y+15} fill="currentColor" fontSize="10">IL</text>
                    </g>
                    <g className="text-green-500 opacity-50">
                        <line x1={cx} y1={cy} x2={icCoords.x} y2={icCoords.y} stroke="currentColor" strokeWidth="2" markerEnd="url(#arrow)" />
                        <text x={icCoords.x} y={icCoords.y-5} fill="currentColor" fontSize="10">IC</text>
                    </g>

                     {/* Main I_total (Sum) */}
                     <g className="text-neon-purple">
                        <line x1={cx} y1={cy} x2={iTotalCoords.x} y2={iTotalCoords.y} stroke="currentColor" strokeWidth="3" markerEnd="url(#arrow)" />
                        <text x={iTotalCoords.x + 10} y={iTotalCoords.y} fill="currentColor" fontSize="12" fontWeight="bold">
                            I_total ({data.vec_Itotal.mag.toFixed(2)}A, {((data.vec_Itotal.ang * 180)/Math.PI).toFixed(0)}°)
                        </text>
                    </g>

                     {/* Voltage Reference */}
                     <g className="text-white">
                        <line x1={cx} y1={cy} x2={vSourceCoords.x} y2={vSourceCoords.y} stroke="currentColor" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#arrow)" />
                        <text x={vSourceCoords.x + 10} y={vSourceCoords.y} fill="currentColor" fontSize="12" fontWeight="bold">V_ref</text>
                    </g>
                </>
            )}

        </svg>

        {/* Floating Controls Overlay */}
        <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur border border-slate-700 p-4 rounded-xl shadow-xl w-64 max-h-[90%] overflow-y-auto z-10">
            <h3 className="text-white font-bold mb-4 flex items-center gap-2">⚙️ Parameters</h3>
            
            <div className="space-y-4">
                <Control label="Voltage (V_pk)" val={voltageAmp} set={setVoltageAmp} min={1} max={50} step={1} unit="V" color="text-white" />
                <Control label="Frequency (f)" val={frequency} set={setFrequency} min={10} max={200} step={5} unit="Hz" color="text-yellow-400" />
                <Control label="Resistance (R)" val={resistance} set={setResistance} min={10} max={500} step={10} unit="Ω" color="text-science-400" />
                <Control label="Inductance (L)" val={inductance} set={setInductance} min={1} max={200} step={1} unit="mH" color="text-red-400" />
                <Control label="Capacitance (C)" val={capacitance} set={setCapacitance} min={1} max={200} step={1} unit="µF" color="text-green-400" />
            </div>

            <div className="mt-6 pt-4 border-t border-slate-700 text-xs space-y-2 font-mono">
                <div className="flex justify-between text-slate-300">
                    <span>Impedance (Z):</span>
                    <span>{data.Z_mag.toFixed(1)} Ω</span>
                </div>
                <div className="flex justify-between text-yellow-400">
                    <span>Z Phase (φ):</span>
                    <span>{data.phiDeg.toFixed(1)}°</span>
                </div>
                 <div className="flex justify-between text-white border-t border-slate-800 pt-1">
                    <span>V_Source:</span>
                    <span>{voltageAmp} V <span className="opacity-50">∠ {circuitType === 'SERIES' ? data.phiDeg.toFixed(0) : '0'}°</span></span>
                </div>
                <div className="flex justify-between text-neon-purple">
                    <span>I_Total:</span>
                    <span>{data.I_total_mag.toFixed(2)} A <span className="opacity-50">∠ {circuitType === 'PARALLEL' ? (-data.phiDeg).toFixed(0) : '0'}°</span></span>
                </div>
                
                <div className="flex justify-between text-red-400 mt-2">
                    <span>XL:</span>
                    <span>{data.XL.toFixed(1)} Ω</span>
                </div>
                <div className="flex justify-between text-green-400">
                    <span>XC:</span>
                    <span>{data.XC.toFixed(1)} Ω</span>
                </div>
            </div>

            {/* Impedance Triangle Mini-Plot */}
            <div className="mt-4 border-t border-slate-700 pt-2">
                <h4 className="text-white text-[10px] uppercase font-bold mb-2 text-center">
                    {circuitType === 'SERIES' ? 'Impedance Triangle (Z)' : 'Admittance Triangle (Y)'}
                </h4>
                <div className="w-full h-32 bg-slate-950 rounded border border-slate-800 relative">
                     <svg width="100%" height="100%" viewBox={`0 0 ${zSize} ${zSize}`}>
                         <defs>
                             <marker id="z-arrow" markerWidth="4" markerHeight="4" refX="4" refY="2" orient="auto">
                                 <path d="M0,0 L0,4 L4,2 z" fill="currentColor" />
                             </marker>
                         </defs>
                         {/* Axis */}
                         <line x1={0} y1={zCenter.y} x2={zSize} y2={zCenter.y} stroke="#334155" strokeWidth="1" />
                         <line x1={zCenter.x} y1={0} x2={zCenter.x} y2={zSize} stroke="#334155" strokeWidth="1" />
                         
                         {/* R or G */}
                         <line x1={zCenter.x} y1={zCenter.y} x2={zRC.x} y2={zRC.y} stroke="#38bdf8" strokeWidth="2" />
                         
                         {/* X or B */}
                         <line x1={zRC.x} y1={zRC.y} x2={zXC_Tip.x} y2={zXC_Tip.y} stroke="#facc15" strokeWidth="2" strokeDasharray="2 2" />

                         {/* Total Z or Y */}
                         <line x1={zCenter.x} y1={zCenter.y} x2={zTotalC.x} y2={zTotalC.y} stroke="#ffffff" strokeWidth="2" markerEnd="url(#z-arrow)" />
                     </svg>
                     <div className="absolute bottom-1 right-1 text-[8px] text-slate-500">
                         {circuitType === 'SERIES' ? 'Z = R + jX' : 'Y = G + jB'}
                     </div>
                </div>
            </div>
        </div>
      </div>

      {/* 2. Time Domain Waveforms (Bottom Panel) */}
      <div className="h-48 bg-slate-900 border-t border-slate-800 p-2 flex flex-col z-20">
        <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider ml-2 mb-1">Time Domain Signals</h4>
        <div className="flex-1 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.waveforms} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                    <XAxis dataKey="t" hide />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }}
                        formatter={(val: number) => val.toFixed(2)}
                        labelFormatter={() => ''}
                    />
                    <Line type="monotone" dataKey="v" stroke="#ffffff" strokeWidth={2} dot={false} name="Voltage V(t)" isAnimationActive={false} />
                    <Line type="monotone" dataKey="i_scaled" stroke="#b026ff" strokeWidth={2} dot={false} strokeDasharray="4 2" name="Current I(t) (Scaled)" isAnimationActive={false} />
                </LineChart>
            </ResponsiveContainer>
        </div>
        <div className="flex gap-4 justify-center text-[10px] text-slate-400 pb-1">
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-white"></span> Source Voltage</span>
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-neon-purple border-dashed border-b border-t-0"></span> Current (Scaled)</span>
        </div>
      </div>

    </div>
  );
};

const Control = ({ label, val, set, min, max, step, unit, color }: any) => (
  <div>
    <div className="flex justify-between mb-1">
      <label className="text-slate-400 text-xs">{label}</label>
      <span className={`${color} font-mono text-xs`}>{val}{unit}</span>
    </div>
    <input 
      type="range" min={min} max={max} step={step}
      value={val} 
      onChange={(e) => set(Number(e.target.value))}
      className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-white"
    />
  </div>
);