import {View, Animated, Text} from 'react-native';
import React, {useEffect, useRef} from 'react';

import {useTheme} from '../../hooks';

import {styles} from './styles';

import {Theme} from '../../utils/types';

interface LoadingDotProps {
  delay: number;
  theme: Theme;
}

const LoadingDot: React.FC<LoadingDotProps> = ({delay, theme}) => {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0.3,
        duration: 500,
        useNativeDriver: true,
      }),
    ]);

    Animated.loop(animation).start();
  }, [opacity, delay]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: theme.colors.outline,
          opacity,
        },
      ]}
    />
  );
};

export interface LoadingBubbleProps {
  text?: string;
  progress?: number;
}

export const LoadingBubble: React.FC<LoadingBubbleProps> = ({text, progress}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        {backgroundColor: theme.colors.surfaceVariant},
      ]}>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: 4}}>
        <LoadingDot delay={0} theme={theme} />
        <LoadingDot delay={200} theme={theme} />
        <LoadingDot delay={400} theme={theme} />
      </View>
      <View style={{flexDirection: 'column', flex: 1}}>
        {!!text && (
          <Text style={{color: theme.colors.onSurfaceVariant, fontSize: 12, marginLeft: 8}}>
            {text}
          </Text>
        )}
        {typeof progress === 'number' && (
          <View style={{marginLeft: 8, marginTop: 4, height: 4, backgroundColor: 'rgba(0,0,0,0.1)', borderRadius: 2, overflow: 'hidden'}}>
            <View style={{height: '100%', width: `${Math.max(0, Math.min(100, progress))}%`, backgroundColor: theme.colors.primary}} />
          </View>
        )}
      </View>
    </View>
  );
};
