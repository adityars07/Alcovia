// ============================================================
// Alcovia — App Root
// ============================================================

import React, { useState } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { registerRootComponent } from 'expo';
import { AppProvider } from './src/state';
import { HomeScreen } from './src/screens/HomeScreen';
import { FocusScreen } from './src/screens/FocusScreen';
import { SyllabusScreen } from './src/screens/SyllabusScreen';
import { DevPanel } from './src/components/DevPanel';

type Screen = 'home' | 'focus' | 'syllabus';

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');

  const renderScreen = () => {
    switch (currentScreen) {
      case 'focus':
        return <FocusScreen onBack={() => setCurrentScreen('home')} />;
      case 'syllabus':
        return <SyllabusScreen onBack={() => setCurrentScreen('home')} />;
      default:
        return <HomeScreen onNavigate={(s) => setCurrentScreen(s as Screen)} />;
    }
  };

  return (
    <AppProvider>
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        {renderScreen()}
        <DevPanel />
      </View>
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FB',
  },
});

registerRootComponent(App);

