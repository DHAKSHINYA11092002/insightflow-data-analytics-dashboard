
import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import {
  Activity, BarChart3, CheckCircle2, CircleAlert, Database, FileUp,
  FileSpreadsheet, Gauge, Lightbulb, RefreshCw, Rows3, Sparkles,
  Table2, Trash2, Download, ChevronDown, X, ShieldCheck
} from 'lucide-react';

const API = 'http://127.0.0.1:8000';
const COLORS = ['#63d6bd', '#8aa7ff', '#f7bd67', '#c4a3ff', '#ff8e9b', '#65c5e8', '#a7d98b', '#e5a6d1'];

function StatCard({ icon: Icon, label, value, sub }) {
  return <div className="stat-card"><div className="stat-icon"><Icon size={18}/></div><div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div></div>;
}
function Section({ title, note, children, action }) {
  return <section className="panel"><div className="panel-head"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{action}</div>{children}</section>;
}
function Empty({ children = 'Upload a CSV file to see this analysis.' }) {
  return <div className="empty"><Database size={24}/><span>{children}</span></div>;
}
function App() {
  const [file, setFile] = useState(null);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [cleaning, setCleaning] = useState({duplicates:true, numeric:false, categorical:false});
  const [cleanBusy, setCleanBusy] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');

  const upload = async (chosen) => {
    if (!chosen) return;
    setFile(chosen); setData(null); setError(''); setBusy(true);
    try {
      const body = new FormData(); body.append('file', chosen);
      const response = await fetch(`${API}/api/analyze`, { method:'POST', body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Could not analyze this file.');
      setData(result);
      setSelectedCategory(result.categorical_columns[0] || '');
      setActiveTab('overview');
    } catch (e) {
      setError(`${e.message}. Make sure the FastAPI backend is running at ${API}.`);
    } finally { setBusy(false); }
  };

  const downloadClean = async () => {
    if (!file) return;
    setCleanBusy(true); setError('');
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('drop_duplicates', String(cleaning.duplicates));
      body.append('fill_numeric', String(cleaning.numeric));
      body.append('fill_categorical', String(cleaning.categorical));
      const response = await fetch(`${API}/api/clean`, { method:'POST', body });
      if (!response.ok) {
        const result = await response.json(); throw new Error(result.detail || 'Cleaning failed.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'insightflow_cleaned.csv'; a.click();
      URL.revokeObjectURL(url);
    } catch(e) { setError(e.message); }
    finally { setCleanBusy(false); }
  };

  const currentCategory = useMemo(() => data?.categorical_distributions?.[selectedCategory] || [], [data, selectedCategory]);
  const numericCols = data?.numeric_columns || [];
  const categoricalCols = data?.categorical_columns || [];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Activity size={21}/></div><div><b>InsightFlow</b><small>DATA WORKSPACE</small></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav-item ${activeTab==='overview'?'active':''}`} onClick={()=>setActiveTab('overview')}><Gauge size={17}/> Overview</button>
      <button className={`nav-item ${activeTab==='columns'?'active':''}`} onClick={()=>setActiveTab('columns')}><Table2 size={17}/> Column explorer</button>
      <button className={`nav-item ${activeTab==='clean'?'active':''}`} onClick={()=>setActiveTab('clean')}><ShieldCheck size={17}/> Data cleaning</button>
      <div className="sidebar-bottom"><div className="mini-status"><span className="status-dot"></span><span>Local analysis workspace</span></div><p>Your uploaded file is processed locally by the API and is not saved by this app.</p></div>
    </aside>

    <main className="main">
      <header className="topbar"><div><div className="eyebrow">DATA INTELLIGENCE / WORKSPACE</div><h1>Explore your data<span>.</span></h1></div><div className="top-right"><span className="secure"><ShieldCheck size={14}/> Session-only processing</span><div className="avatar">IF</div></div></header>

      <div className="content">
        <div className="welcome-row"><div><h2>Good analysis starts with clarity.</h2><p>Upload a dataset to uncover its structure, quality, and patterns.</p></div><div className="version-pill"><span></span> INSIGHTFLOW 1.0</div></div>

        <div className="upload-panel">
          <div className="upload-copy"><div className="upload-icon"><FileSpreadsheet size={22}/></div><div><h3>{file ? file.name : 'Bring your dataset into focus'}</h3><p>{file ? `${(file.size/1024).toFixed(1)} KB · CSV file` : 'Upload a CSV file to generate an instant data profile and visual summary.'}</p></div></div>
          <label className="upload-button"><FileUp size={16}/>{busy ? 'Analyzing…' : file ? 'Replace dataset' : 'Upload CSV'}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/></label>
        </div>

        {error && <div className="error-banner"><CircleAlert size={17}/><span>{error}</span><button onClick={()=>setError('')}><X size={16}/></button></div>}
        {busy && <div className="loading"><RefreshCw className="spin" size={18}/> Profiling your dataset…</div>}

        {!data && !busy && <div className="starter-grid">
          <div className="starter-card"><div className="starter-icon"><BarChart3/></div><h3>Understand the shape</h3><p>See row counts, data types, missing values, and duplicate records.</p></div>
          <div className="starter-card"><div className="starter-icon"><Sparkles/></div><h3>Find useful signals</h3><p>Review descriptive observations, distributions, and correlations.</p></div>
          <div className="starter-card"><div className="starter-icon"><ShieldCheck/></div><h3>Improve data quality</h3><p>Choose safe cleaning options and export a processed CSV copy.</p></div>
        </div>}

        {data && <>
          <div className="dataset-strip"><div className="file-chip"><FileSpreadsheet size={15}/>{data.filename}</div><span>Analysis complete</span><span className="dataset-dim">{data.overview.rows.toLocaleString()} rows · {data.overview.columns} columns</span></div>
          <div className="tabs">
            {['overview','columns','clean'].map(t=><button key={t} className={activeTab===t?'selected':''} onClick={()=>setActiveTab(t)}>{t==='overview'?'Overview':t==='columns'?'Column explorer':'Data cleaning'}</button>)}
          </div>

          {activeTab==='overview' && <>
            <div className="stats-grid">
              <StatCard icon={Rows3} label="Total records" value={data.overview.rows.toLocaleString()} sub="Rows in dataset"/>
              <StatCard icon={Database} label="Data fields" value={data.overview.columns} sub={`${data.overview.numeric_columns} numeric · ${data.overview.categorical_columns} categorical`}/>
              <StatCard icon={CircleAlert} label="Missing cells" value={data.overview.missing_cells.toLocaleString()} sub={`${data.overview.rows && data.overview.columns ? (data.overview.missing_cells/(data.overview.rows*data.overview.columns)*100).toFixed(1):0}% of all cells`}/>
              <StatCard icon={CopyIcon} label="Duplicate rows" value={data.overview.duplicate_rows.toLocaleString()} sub="Exact row matches"/>
            </div>
            <div className="two-col">
              <Section title="Automated observations" note="Transparent, rule-based checks from your uploaded data">
                <div className="insights">{data.observations.map((o,i)=><div className="insight" key={i}><div className={`insight-icon ${o.type}`}>{o.type==='success'?<CheckCircle2 size={17}/>:o.type==='warning'?<CircleAlert size={17}/>:<Lightbulb size={17}/>}</div><div><b>{o.title}</b><p>{o.detail}</p></div></div>)}</div>
              </Section>
              <Section title="Categorical distribution" note="Top values in a selected category" action={categoricalCols.length>0?<select className="small-select" value={selectedCategory} onChange={e=>setSelectedCategory(e.target.value)}>{categoricalCols.map(c=><option key={c}>{c}</option>)}</select>:null}>
                {currentCategory.length ? <ResponsiveContainer width="100%" height={250}><BarChart data={currentCategory} margin={{top:8,right:8,left:-18,bottom:35}}><CartesianGrid strokeDasharray="3 3" stroke="#263247"/><XAxis dataKey="label" tick={{fill:'#9aa8bd',fontSize:10}} angle={-25} textAnchor="end" interval={0}/><YAxis tick={{fill:'#9aa8bd',fontSize:10}}/><Tooltip contentStyle={{background:'#172235',border:'1px solid #2b3b52',borderRadius:10,color:'#fff'}}/><Bar dataKey="count" fill="#63d6bd" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>:<Empty>{'No categorical columns available in this dataset.'}</Empty>}
              </Section>
            </div>
            <div className="two-col">
              <Section title="Numeric distribution" note="Histogram for the first available numeric field">
                {numericCols.length ? <ResponsiveContainer width="100%" height={230}><BarChart data={data.numeric_distributions[numericCols[0]]||[]} margin={{top:8,right:8,left:-18,bottom:25}}><CartesianGrid strokeDasharray="3 3" stroke="#263247"/><XAxis dataKey="range" tick={{fill:'#9aa8bd',fontSize:9}} angle={-20} textAnchor="end" interval="preserveStartEnd"/><YAxis tick={{fill:'#9aa8bd',fontSize:10}}/><Tooltip contentStyle={{background:'#172235',border:'1px solid #2b3b52',borderRadius:10,color:'#fff'}}/><Bar dataKey="count" fill="#8aa7ff" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>:<Empty>{'No numeric columns available in this dataset.'}</Empty>}
              </Section>
              <Section title="Dataset composition" note="Numeric and categorical field counts">
                {data.overview.columns ? <div className="composition"><ResponsiveContainer width="48%" height={190}><PieChart><Pie data={[{name:'Numeric',value:data.overview.numeric_columns},{name:'Categorical',value:data.overview.categorical_columns}]} dataKey="value" nameKey="name" innerRadius={53} outerRadius={78} paddingAngle={4}><Cell fill="#63d6bd"/><Cell fill="#8aa7ff"/></Pie><Tooltip contentStyle={{background:'#172235',border:'1px solid #2b3b52',borderRadius:10,color:'#fff'}}/></PieChart></ResponsiveContainer><div className="legend"><div><i className="mint"></i><span>Numeric fields</span><b>{data.overview.numeric_columns}</b></div><div><i className="blue"></i><span>Categorical fields</span><b>{data.overview.categorical_columns}</b></div><small>Memory footprint: {data.overview.memory_kb.toLocaleString()} KB</small></div></div>:<Empty/>}
              </Section>
            </div>
            {data.correlation.columns.length>1 && <Section title="Correlation matrix" note="Pearson correlation between numeric columns (descriptive, not causal)"><div className="table-wrap"><table className="data-table"><thead><tr><th>Field</th>{data.correlation.columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{data.correlation.rows.map((row,i)=><tr key={i}><td className="strong">{data.correlation.columns[i]}</td>{row.map((v,j)=><td key={j}>{v===null?'—':Number(v).toFixed(2)}</td>)}</tr>)}</tbody></table></div></Section>}
            <Section title="Data preview" note="First 8 rows from your uploaded dataset"><DataTable rows={data.preview} columns={data.columns.map(c=>c.name)}/></Section>
          </>}

          {activeTab==='columns' && <Section title="Column explorer" note="A field-by-field view of type, completeness, and summary information"><div className="table-wrap"><table className="data-table"><thead><tr><th>Column</th><th>Type</th><th>Missing</th><th>Unique</th><th>Summary / most common values</th></tr></thead><tbody>{data.columns.map(c=><tr key={c.name}><td className="strong">{c.name}</td><td><span className="type-tag">{c.dtype}</span></td><td>{c.missing.toLocaleString()} <small>({c.missing_percent}%)</small></td><td>{c.unique.toLocaleString()}</td><td>{c.statistics?`Mean ${c.statistics.mean ?? '—'} · Median ${c.median ?? '—'} · Min ${c.statistics.min ?? '—'} · Max ${c.statistics.max ?? '—'}`:(c.top_values||[]).slice(0,3).map(x=>`${x.label} (${x.count})`).join(' · ')}</td></tr>)}</tbody></table></div></Section>}

          {activeTab==='clean' && <div className="two-col clean-grid"><Section title="Cleaning options" note="Choose which transformations to apply to a downloadable copy."><div className="check-list">
            <label><input type="checkbox" checked={cleaning.duplicates} onChange={e=>setCleaning({...cleaning,duplicates:e.target.checked})}/><span><b>Remove exact duplicate rows</b><small>Keep the first occurrence of each fully identical row.</small></span></label>
            <label><input type="checkbox" checked={cleaning.numeric} onChange={e=>setCleaning({...cleaning,numeric:e.target.checked})}/><span><b>Fill missing numeric values</b><small>Replace missing numeric cells with that column's median.</small></span></label>
            <label><input type="checkbox" checked={cleaning.categorical} onChange={e=>setCleaning({...cleaning,categorical:e.target.checked})}/><span><b>Fill missing categorical values</b><small>Replace missing text/category cells with the most frequent value.</small></span></label>
          </div><button className="primary-button wide" onClick={downloadClean} disabled={cleanBusy}>{cleanBusy?<RefreshCw className="spin" size={16}/>:<Download size={16}/>} {cleanBusy?'Preparing file…':'Download cleaned CSV'}</button></Section>
          <Section title="Before you clean" note="A few practical checks"><div className="clean-note"><ShieldCheck size={20}/><b>Keep the original dataset unchanged.</b><p>InsightFlow creates a separate CSV download. Review the data dictionary and business meaning before deciding whether median or mode imputation is appropriate.</p></div><div className="clean-metrics"><div><span>Detected duplicate rows</span><b>{data.overview.duplicate_rows}</b></div><div><span>Detected missing cells</span><b>{data.overview.missing_cells}</b></div></div></Section></div>}
        </>}
        <footer>INSIGHTFLOW <span>·</span> Built for exploratory data analysis <span>·</span> CSV processing workspace</footer>
      </div>
    </main>
  </div>;
}

function CopyIcon(props) { return <Rows3 {...props}/>; }
function DataTable({rows, columns}) {
  if (!rows?.length) return <Empty/>;
  return <div className="table-wrap"><table className="data-table"><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{columns.map(c=><td key={c}>{r[c]===null?'—':String(r[c])}</td>)}</tr>)}</tbody></table></div>;
}
export default App;
