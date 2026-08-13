import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';

interface VectorPoint {
  x: number;
  y: number;
}

export interface SkiaRenderPayload {
  status: 'success';
  render_primitive: 'line_strip' | 'polygon';
  vectors: VectorPoint[];
}

interface Props {
  payload: SkiaRenderPayload;
  width?: number;
  height?: number;
}

export const SkiaVectorCanvas: React.FC<Props> = ({ payload, width = 300, height = 300 }) => {
  const path = Skia.Path.Make();
  
  if (payload.vectors && payload.vectors.length > 0) {
    // Map normalized vectors (0.0 - 1.0) to actual canvas dimensions
    const startPoint = payload.vectors[0];
    path.moveTo(startPoint.x * width, (1 - startPoint.y) * height);
    
    for (let i = 1; i < payload.vectors.length; i++) {
      const point = payload.vectors[i];
      path.lineTo(point.x * width, (1 - point.y) * height);
    }
    
    if (payload.render_primitive === 'polygon') {
      path.close();
    }
  }

  return (
    <View style={[styles.container, { width, height }]}>
      <Canvas style={{ flex: 1 }}>
        <Path 
          path={path} 
          color="cyan" 
          style="stroke" 
          strokeWidth={2} 
          antiAlias={true}
        />
      </Canvas>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
    borderRadius: 8,
    overflow: 'hidden',
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
});
