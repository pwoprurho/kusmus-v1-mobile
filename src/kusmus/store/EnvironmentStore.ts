import {makeAutoObservable, runInAction} from 'mobx';
import Geolocation from '@react-native-community/geolocation';
import Speech from '@pocketpalai/react-native-speech';
import {modelStore} from '../../store';
import {newsStore} from './NewsStore';
import {agendaStore} from './AgendaStore';

import axios from 'axios';

export interface LocationData {
  latitude: number;
  longitude: number;
  placeName: string;
}

export interface WeatherData {
  temperature: number;
  condition: string;
}

export class EnvironmentStore {
  location: LocationData | null = null;
  weather: WeatherData | null = null;
  situationalAwareness: string = "Monitoring local sector...";
  isUpdating = false;
  isTransitMode = false;
  homeLatitude: number | null = null;
  homeLongitude: number | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  setHomeCoordinates(lat: number, lon: number) {
    this.homeLatitude = lat;
    this.homeLongitude = lon;
  }

  async updateEnvironment() {
    runInAction(() => {
      this.isUpdating = true;
    });

    try {
      // Real Geolocation
      Geolocation.getCurrentPosition(
        async (position) => {
          const {latitude, longitude} = position.coords;
          
          // Geofencing Check: Set home base on first acquisition if unset
          if (this.homeLatitude === null || this.homeLongitude === null) {
            this.homeLatitude = latitude;
            this.homeLongitude = longitude;
          }
          
          const dist = Math.sqrt(
            Math.pow(latitude - this.homeLatitude, 2) + Math.pow(longitude - this.homeLongitude, 2),
          );
          const isTransit = dist > 0.005; // ~500 meters approximation
          
          let weatherData: WeatherData = this.weather || { temperature: 24, condition: 'Clear' };
          try {
            const weatherRes = await axios.get(
              `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}&current_weather=true`,
              {timeout: 3500},
            );
            if (weatherRes.data?.current_weather) {
              const cw = weatherRes.data.current_weather;
              const code = cw.weathercode;
              let condition = 'Clear';
              if (code >= 1 && code <= 3) condition = 'Partly Cloudy';
              else if (code >= 45 && code <= 48) condition = 'Foggy';
              else if (code >= 51 && code <= 67) condition = 'Rainy';
              else if (code >= 71 && code <= 77) condition = 'Snowy';
              else if (code >= 80 && code <= 82) condition = 'Showers';
              else if (code >= 95) condition = 'Thunderstorm';
              weatherData = {
                temperature: Math.round(cw.temperature),
                condition,
              };
            }
          } catch {
            // Graceful fallback to cached or default ambient weather when offline
          }

          let transitChanged = false;
          runInAction(() => {
            if (this.isTransitMode !== isTransit) {
              this.isTransitMode = isTransit;
              transitChanged = true;
            }
            this.location = {
              latitude,
              longitude,
              placeName: isTransit ? 'In Transit' : 'Home Base',
            };
            this.weather = weatherData;
          });

          this.generateSituationalAwareness();

          if (transitChanged && isTransit) {
            this.triggerTransitTTS();
          }

          runInAction(() => {
            this.isUpdating = false;
          });
        },
        (error) => {
          console.warn('Geolocation error:', error);
          runInAction(() => {
            this.isUpdating = false;
          });
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
      );
    } catch (e) {
      runInAction(() => {
        this.isUpdating = false;
      });
    }
  }

  async triggerTransitTTS() {
    try {
      const nextEvent = agendaStore.events.length > 0 ? agendaStore.events[0].title : 'No upcoming events';
      const topNews = newsStore.rawFeed.length > 0 ? newsStore.rawFeed[0].title : 'No breaking news';

      const speechText = `You have entered transit mode. Your next event is ${nextEvent}. The latest headline is: ${topNews}.`;
      await Speech.speak(speechText, 'en-US');
    } catch (e) {
      console.warn('TTS failed:', e);
    }
  }

  async generateSituationalAwareness() {
    if (!modelStore.engine || !this.location || !this.weather) return;

    try {
      const prompt = `System: You are an autonomous monitoring agent. The user is currently at ${this.location.placeName}. The weather is ${this.weather.temperature}F and ${this.weather.condition}. Write a 1-sentence tactical observation or situational awareness thought for the user's HUD. Keep it brief, cyber-themed, and serious.
Observation:`;
      
      let responseText = '';
      await modelStore.engine.completion({
        prompt,
        temperature: 0.5,
        n_predict: 40,
      }, (chunk) => {
        responseText += chunk;
      });

      if (responseText.trim()) {
        runInAction(() => {
          this.situationalAwareness = responseText.trim().replace(/^"|"$/g, '');
        });
      }
    } catch (e) {
      console.warn('Failed to generate situational awareness:', e);
    }
  }
}

export const environmentStore = new EnvironmentStore();
