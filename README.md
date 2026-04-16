# Entrevistas continuas - Convertidor a CSV

Proyecto React + Vite para transformar respuestas estructuradas de entrevistas en una fila CSV lista para la matriz.

## Recomendación de despliegue

### Opción recomendada: Vercel

Vercel es la forma más rápida para este tipo de app estática:

1. Crea un repositorio en GitHub y sube el proyecto.
2. Abre https://vercel.com y conecta tu cuenta con el repositorio.
3. Vercel detecta automáticamente un proyecto Vite + React.
4. Usa `npm install` y `npm run build` localmente para verificar antes de desplegar.

Vercel es más simple que GitHub Pages porque no necesitas configuración extra de rutas ni `gh-pages`.

### Alternativa: GitHub Pages

Si prefieres GitHub Pages, el flujo es:

1. Crear repositorio en GitHub.
2. Subir el proyecto.
3. Hacer `npm run build`.
4. Publicar `dist/` como página estática.

> En Vite, GitHub Pages suele requerir `base` y configuración de ruta si el repositorio no está en la raíz del dominio.

## Uso local

```bash
npm install
npm run dev
```

Luego abre la URL que muestra Vite en tu navegador.

## Compilar para producción

```bash
npm run build
```

## Archivos principales

- `src/App.tsx`: lógica y UI principal.
- `src/main.tsx`: punto de entrada.
- `src/index.css`: estilos globales.
- `vite.config.ts`: configuración del bundler.
