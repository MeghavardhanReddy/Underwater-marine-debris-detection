import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-three',
              test: /node_modules[\\/]three/,
            },
            {
              name: 'vendor-reactflow',
              test: /node_modules[\\/]@xyflow/,
            },
          ],
        },
      },
    },
  },
})
