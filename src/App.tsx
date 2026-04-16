import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Sparkles,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Copy,
} from 'lucide-react';

const HEADERS = [
  'Fecha',
  'Nombre',
  'DNI',
  'Edad',
  'Región',
  'Unidad familiar',
  'Ocupación',
  'Perfilado chequeado',
  'Plataformas',
  'Tv (Cantidad)',
  'Para ver Flow',
  'Deco',
  'Tipo de entretenimiento',
  'Contenido relacionado',
  'Descripción día típico en la semana',
  'Momento y con quién',
  'Plataforma donde lo consume, si aplica',
  'Dispositivo donde lo consume',
  'Contenido que acompaña otra actividad',
  '¿Lo considera entretenimiento? ¿Por qué?',
  '¿Cómo elige qué ver?',
  'Asociacion al entretenimiento',
  '¿Flow es una actividad que hace para entretenerse?',
  'Para que usa Flow y en que momento',
  'Experiencia de uso',
  'Necesidad de ayuda',
  'Temas de UX que rompen o no sabe usar (must-P0-1)',
  'Temas de UX de mejora (nice to have-P2)',
  'Nuevas ideas',
] as const;

const DEFAULT_VALUE = 'No surge de la entrevista';

type Header = (typeof HEADERS)[number];
type RowData = Record<Header, string>;

type ParseResult = {
  row: RowData;
  parsedFields: number;
  missingFields: number;
};

type TestResult = {
  name: string;
  ok: boolean;
  error?: string;
};

function buildEmptyRow(): RowData {
  return Object.fromEntries(HEADERS.map((header) => [header, DEFAULT_VALUE])) as RowData;
}

function escapeCsv(value: string): string {
  const text = String(value ?? '');
  const needsQuotes = text.includes(',') || text.includes('"') || text.includes('\n');
  if (!needsQuotes) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

function jsonToCsv(row: RowData): string {
  const headerLine = HEADERS.map((header) => escapeCsv(header)).join(',');
  const valueLine = HEADERS.map((header) => escapeCsv(row[header] ?? DEFAULT_VALUE)).join(',');
  return `${headerLine}\n${valueLine}`;
}

function jsonToTsv(row: RowData): string {
  const headerLine = HEADERS.join('\t');
  const valueLine = HEADERS.map((header) => String(row[header] ?? DEFAULT_VALUE).replace(/\r?\n/g, ' ')).join('\t');
  return `${headerLine}\n${valueLine}`;
}

function normalizeText(text: string): string {
  return String(text ?? '')
    .replace(/\r/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitLabelAndValue(line: string): { label: string; value: string } | null {
  const separatorIndex = line.indexOf(':');
  if (separatorIndex === -1) return null;

  const label = line.slice(0, separatorIndex).trim();
  const value = line.slice(separatorIndex + 1).trim();

  if (!label) return null;
  return { label, value };
}

function isHeaderLabel(label: string): label is Header {
  return (HEADERS as readonly string[]).includes(label);
}

function parseStructuredInterview(text: string): ParseResult {
  const normalized = normalizeText(text);
  const row = buildEmptyRow();

  if (!normalized) {
    return {
      row,
      parsedFields: 0,
      missingFields: HEADERS.length,
    };
  }

  const lines = normalized.split('\n');
  let currentHeader: Header | null = null;
  let buffer: string[] = [];

  const flushCurrent = () => {
    if (!currentHeader) return;
    const content = normalizeText(buffer.join('\n'));
    row[currentHeader] = content || DEFAULT_VALUE;
    currentHeader = null;
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const pair = splitLabelAndValue(line);

    if (pair && isHeaderLabel(pair.label)) {
      flushCurrent();
      currentHeader = pair.label;
      buffer = pair.value ? [pair.value] : [];
      continue;
    }

    if (currentHeader) {
      buffer.push(line);
    }
  }

  flushCurrent();

  const parsedFields = HEADERS.filter((header) => row[header] !== DEFAULT_VALUE).length;
  return {
    row,
    parsedFields,
    missingFields: HEADERS.length - parsedFields,
  };
}

function buildSafeFileName(name: string): string {
  const base = name !== DEFAULT_VALUE ? name : 'entrevista';
  const safeName = base
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü\s-]/gi, '')
    .trim()
    .replace(/\s+/g, '_');

  return `${safeName || 'entrevista'}_matriz.csv`;
}

function createObjectUrl(content: string, mimeType: string): string {
  const blob = new Blob([content], { type: mimeType });
  return URL.createObjectURL(blob);
}

function triggerBrowserDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (document.body.contains(link)) {
      document.body.removeChild(link);
    }
  }, 0);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall back below
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }

  document.body.removeChild(textarea);
  return copied;
}

function runSelfTests(): TestResult[] {
  const sample = [
    'Fecha: 6 mar 2026',
    'Nombre: Fernando Sandoval',
    'DNI: No surge de la entrevista',
    'Momento y con quién:',
    '',
    '* Solo: deportes, contenido específico',
    '* Con pareja: series/películas',
    '',
    'Nuevas ideas:',
    '',
    '* Mejorar acceso directo a información de programas durante el zapping',
  ].join('\n');

  const parsedSample = parseStructuredInterview(sample);

  const cases = [
    {
      name: 'normalizeText compacta saltos extras',
      run: () => normalizeText('Hola\n\n\nMundo') === 'Hola\n\nMundo',
    },
    {
      name: 'splitLabelAndValue detecta etiqueta y valor',
      run: () => {
        const result = splitLabelAndValue('Nombre: Fernando');
        return result?.label === 'Nombre' && result?.value === 'Fernando';
      },
    },
    {
      name: 'splitLabelAndValue ignora líneas sin dos puntos',
      run: () => splitLabelAndValue('Sin separador') === null,
    },
    {
      name: 'parseStructuredInterview parsea campos simples',
      run: () => parsedSample.row['Nombre'] === 'Fernando Sandoval' && parsedSample.row['Fecha'] === '6 mar 2026',
    },
    {
      name: 'parseStructuredInterview conserva bullets multilínea',
      run: () =>
        parsedSample.row['Momento y con quién'].includes('* Solo: deportes, contenido específico') &&
        parsedSample.row['Momento y con quién'].includes('* Con pareja: series/películas'),
    },
    {
      name: 'parseStructuredInterview completa default en faltantes',
      run: () => parsedSample.row['Edad'] === DEFAULT_VALUE,
    },
    {
      name: 'jsonToCsv incluye todos los headers',
      run: () => jsonToCsv(buildEmptyRow()).split('\n')[0].split(',').length === HEADERS.length,
    },
    {
      name: 'jsonToTsv incluye tabs y dos filas',
      run: () => {
        const tsv = jsonToTsv(buildEmptyRow());
        return tsv.split('\n').length === 2 && tsv.includes('\t');
      },
    },
    {
      name: 'escapeCsv pone comillas cuando hay comas',
      run: () => escapeCsv('hola, mundo') === '"hola, mundo"',
    },
    {
      name: 'buildSafeFileName genera nombre csv',
      run: () => buildSafeFileName('Fernando Sandoval') === 'fernando_sandoval_matriz.csv',
    },
  ];

  return cases.map((testCase) => {
    try {
      return { name: testCase.name, ok: Boolean(testCase.run()) };
    } catch (error) {
      return {
        name: testCase.name,
        ok: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      };
    }
  });
}

export default function App() {
  const [rawInput, setRawInput] = useState('');
  const [status, setStatus] = useState('');
  const [statusTone, setStatusTone] = useState<'neutral' | 'success' | 'error'>('neutral');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadFileName, setDownloadFileName] = useState('entrevista_matriz.csv');

  const testResults = useMemo(() => runSelfTests(), []);
  const parseResult = useMemo(() => parseStructuredInterview(rawInput), [rawInput]);
  const completedRow = parseResult.row;
  const allTestsPassed = testResults.every((result) => result.ok);

  const setSuccessStatus = (message: string) => {
    setStatus(message);
    setStatusTone('success');
  };

  const setErrorStatus = (message: string) => {
    setStatus(message);
    setStatusTone('error');
  };

  const setNeutralStatus = (message: string) => {
    setStatus(message);
    setStatusTone('neutral');
  };

  const prepareCsvDownload = () => {
    if (!rawInput.trim()) {
      setErrorStatus('Primero pegá el resultado del otro chat.');
      return null;
    }

    const csv = jsonToCsv(completedRow);
    const fileName = buildSafeFileName(completedRow['Nombre']);
    const url = createObjectUrl(csv, 'text/csv;charset=utf-8');

    setDownloadFileName(fileName);
    setDownloadUrl((previousUrl) => {
      if (previousUrl) {
        URL.revokeObjectURL(previousUrl);
      }
      return url;
    });

    return { csv, fileName, url };
  };

  const handleDownloadCsv = () => {
    const prepared = prepareCsvDownload();
    if (!prepared) return;

    try {
      triggerBrowserDownload(prepared.url, prepared.fileName);
      setSuccessStatus('CSV preparado. Si no se descargó automáticamente, usá el enlace que aparece abajo.');
    } catch {
      setNeutralStatus('El CSV quedó listo en el enlace manual de descarga.');
    }
  };

  const handleCopyCsv = async () => {
    if (!rawInput.trim()) {
      setErrorStatus('Primero pegá el resultado del otro chat.');
      return;
    }

    const copied = await copyTextToClipboard(jsonToCsv(completedRow));
    if (copied) {
      setSuccessStatus('CSV copiado al portapapeles.');
    } else {
      setErrorStatus('No pude copiar el CSV automáticamente.');
    }
  };

  const handleCopyTsv = async () => {
    if (!rawInput.trim()) {
      setErrorStatus('Primero pegá el resultado del otro chat.');
      return;
    }

    const copied = await copyTextToClipboard(jsonToTsv(completedRow));
    if (copied) {
      setSuccessStatus('Formato Excel copiado (TSV). Pegalo directo en Excel.');
    } else {
      setErrorStatus('No pude copiar el formato Excel automáticamente.');
    }
  };

  const handleReset = () => {
    setRawInput('');
    setStatus('');
    setStatusTone('neutral');
    setDownloadFileName('entrevista_matriz.csv');
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl('');
    }
  };

  const loadExample = () => {
    setRawInput(`Fecha: 6 mar 2026
Nombre: Fernando Sandoval
DNI: No surge de la entrevista
Edad: No surge de la entrevista
Región: Tandil, Buenos Aires
Unidad familiar: Vive con su pareja y su hijo pequeño (2 años)
Ocupación: Programador (home office)
Perfilado chequeado: No surge de la entrevista

Plataformas: Netflix, Prime Video, Disney+, Flow, Spotify, YouTube
Tv (Cantidad): 2
Para ver Flow: Smart TV con Flowbox; uso ocasional en celular
Deco: Flowbox (1 en uso principal)

Tipo de entretenimiento: Deportes en vivo (fútbol), realities (talento/cocina), recitales, series y películas, contenido infantil, música/radio
Contenido relacionado: Partidos de fútbol, MasterChef, realities de canto, recitales en vivo, series (Netflix), contenido infantil en YouTube, radio/música en Spotify

Descripción día típico en la semana: Trabaja de 9 a 18 en home office sin consumo de TV. Durante el trabajo escucha música o radio. Luego de trabajar consume contenido en la TV, condicionado por la dinámica familiar (hijo pequeño).

Momento y con quién:

* Solo: deportes, contenido específico
* Con pareja: series/películas (principalmente fines de semana)
* Con familia: uso compartido de TV (incluye contenido infantil del hijo)

Plataforma donde lo consume, si aplica: Netflix, Disney+, Prime Video, Flow, YouTube, Spotify

Dispositivo donde lo consume: Principalmente Smart TV con Flowbox; ocasionalmente celular

Contenido que acompaña otra actividad: Música, radio o YouTube durante el trabajo
¿Lo considera entretenimiento? ¿Por qué?: No lo considera entretenimiento principal, sino acompañamiento mientras trabaja o realiza otras actividades

¿Cómo elige qué ver?: A partir de recomendaciones (ej. mails de sitios como Sensacine), sugerencias de plataformas o exploración directa dentro de las apps según interés propio o compartido con su pareja

Asociacion al entretenimiento: Asocia el entretenimiento a ver deportes en vivo, realities, series, películas y recitales. Flow está asociado principalmente a TV en vivo y eventos (deportes/recitales), no tanto a exploración de contenido on demand

¿Flow es una actividad que hace para entretenerse?: Sí, principalmente en el consumo de TV en vivo, deportes y recitales

Para que usa Flow y en que momento:
Usa Flow para ver TV en vivo, deportes, realities y recitales. También para ver contenido emitido previamente (catch-up). Principalmente lo utiliza por la noche o en momentos de ocio

Experiencia de uso:
Percibe una experiencia mixta: valora funcionalidades como ver contenido pasado y el rendimiento del Flowbox, pero identifica diferencias negativas en velocidad de cambio de canal, navegación y calidad de imagen respecto a otras plataformas o al deco anterior

Necesidad de ayuda:
No surge de la entrevista

Temas de UX que rompen o no sabe usar (must-P0-1):

* Fallas en reproducción de contenido pasado (errores al cargar contenido emitido previamente, aproximadamente 20–30% de las veces)

Temas de UX de mejora (nice to have-P2):

* Lentitud en el cambio de canal (pérdida de inmediatez vs deco anterior)
* Aparición de guía lateral que interfiere en el zapping tradicional
* Pérdida de información contextual rápida (horarios de programas)
* Navegación poco dinámica en guía de contenido pasado
* Diferencias de calidad de imagen respecto a otras plataformas
* Bajo uso de la home y contenido on demand por falta de descubrimiento

Nuevas ideas:

* Incorporar accesos rápidos o bookmarks para contenido emitido previamente
* Mejorar acceso directo a información de programas durante el zapping`);
    setSuccessStatus('Ejemplo cargado.');
  };

  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  const statusClassName = useMemo(() => {
    if (statusTone === 'success') return 'status success';
    if (statusTone === 'error') return 'status error';
    return 'status neutral';
  }, [statusTone]);

  return (
    <div className="app-shell">
      <div className="container">
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="badge">Entrevistas continuas</span>
            <h1 className="page-title">Convertidor a CSV de la matriz de entrevistas</h1>
            <p className="page-copy">
              Pegá el resultado que te devolvió otro chat usando su formato con campos como “Fecha:”, “Nombre:”, “Experiencia de uso:” y la app arma sola la fila de la matriz para descargar en CSV.
            </p>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <Sparkles className="icon" /> 1. Pegar resultado del otro chat
              </div>
            </div>
            <div className="card-content">
              <div className="info-panel">
                <p className="info-title">Cómo usarlo</p>
                <ol className="steps-list">
                  <li>Corré tu prompt y la transcripción en otro chat.</li>
                  <li>Copiá el resultado completo.</li>
                  <li>Pegalo en este cuadro.</li>
                  <li>Revisá la vista previa.</li>
                  <li>Descargá el CSV o usá el enlace manual si tu navegador bloquea la descarga automática.</li>
                </ol>
              </div>

              <div className="actions-row">
                <button onClick={loadExample} className="button outline">Cargar ejemplo</button>
                <button onClick={handleReset} className="button outline">
                  <Trash2 className="icon-sm" /> Limpiar
                </button>
                <button onClick={handleDownloadCsv} className="button">
                  <Download className="icon-sm" /> Descargar CSV
                </button>
                <button onClick={handleCopyCsv} className="button outline">
                  <Copy className="icon-sm" /> Copiar CSV
                </button>
                <button onClick={handleCopyTsv} className="button outline">
                  <Copy className="icon-sm" /> Copiar para Excel
                </button>
              </div>

              {status ? <p className={statusClassName}>{status}</p> : null}

              {downloadUrl ? (
                <div className="manual-download">
                  <p className="manual-title">Descarga manual lista</p>
                  <a href={downloadUrl} download={downloadFileName} className="manual-link">
                    Hacer click acá para descargar el CSV
                  </a>
                </div>
              ) : null}

              <div className="field-group">
                <label className="label">Resultado del otro chat</label>
                <textarea
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Pegá acá el texto completo que te devolvió el otro chat..."
                  className="textarea"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <FileText className="icon" /> 2. Vista previa de la fila
              </div>
            </div>
            <div className="card-content">
              <div className="preview-header">
                {parseResult.parsedFields > 0 ? (
                  <div className="highlight success">
                    <CheckCircle2 className="icon-sm" />
                    <span>{parseResult.parsedFields} campos detectados</span>
                  </div>
                ) : (
                  <div className="highlight warn">
                    <AlertCircle className="icon-sm" />
                    <span>Pegá un resultado para ver la matriz</span>
                  </div>
                )}
                <div className="highlight info">{parseResult.missingFields} campos pendientes o vacíos</div>
              </div>

              <div className="preview-list">
                {HEADERS.map((header) => (
                  <div key={header} className="field-card">
                    <p className="field-label">{header}</p>
                    <p className="field-value">{completedRow[header]}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Qué formato reconoce</div>
            </div>
            <div className="card-content">
              <p>La app reconoce líneas como “Fecha: …”, “Nombre: …”, “Experiencia de uso: …”.</p>
              <p>También soporta bloques multilínea y bullets debajo de un campo, por ejemplo en “Momento y con quién” o “Nuevas ideas”.</p>
              <p>Si falta un campo, lo completa automáticamente con “No surge de la entrevista”.</p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Checks internos</div>
            </div>
            <div className="card-content">
              <p className={allTestsPassed ? 'status success' : 'status error'}>
                {allTestsPassed ? 'Todos los checks básicos pasaron.' : 'Hay checks básicos fallando.'}
              </p>
              <div className="test-list">
                {testResults.map((result) => (
                  <div key={result.name} className="test-card">
                    <p className={result.ok ? 'status success' : 'status error'}>
                      {result.ok ? 'OK' : 'Error'} — {result.name}
                    </p>
                    {!result.ok && result.error ? <p className="field-value">{result.error}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
