import { useState, useEffect } from 'react';
import { Health } from '@capgo/capacitor-health';
import { Capacitor } from '@capacitor/core';

export function useHealthData() {
  const [steps, setSteps] = useState<number>(0);
  const [sleepHours, setSleepHours] = useState<number>(0);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const initHealth = async () => {
      if (!Capacitor.isNativePlatform()) {
        setIsLoading(false);
        return;
      }

      try {
        const status = await Health.checkAuthorization({ read: ['steps', 'sleep'] });
        if (status.readAuthorized.includes('steps') || status.readAuthorized.includes('sleep')) {
          await fetchData(false);
        } else {
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Failed to check authorization:", error);
        setIsLoading(false);
      }
    };

    initHealth();
  }, []);

  const requestPermissions = async () => {
    if (!Capacitor.isNativePlatform()) {
      alert("Health API (Health Connect / HealthKit) werkt enkel in de native app.");
      return;
    }

    try {
      await Health.requestAuthorization({
        read: ['steps', 'sleep']
      });
      setIsAuthorized(true);
      await fetchData(true);
    } catch (error) {
      console.error("Failed to request health permissions", error);
      setIsAuthorized(false);
    }
  };

  const fetchData = async (showError = false) => {
    if (!Capacitor.isNativePlatform()) return;

    setIsLoading(true);
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Stappen vandaag
      // We gebruiken readSamples i.p.v. query
      const stepData = await Health.readSamples({
        dataType: 'steps',
        startDate: today.toISOString(),
        endDate: new Date().toISOString(),
      });
      
      const totalSteps = stepData.samples?.reduce((acc: number, curr: any) => acc + curr.value, 0) || 0;
      setSteps(totalSteps);

      // Slaap afgelopen 24u
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const sleepData = await Health.readSamples({
        dataType: 'sleep',
        startDate: yesterday.toISOString(),
        endDate: new Date().toISOString(),
      });
      
      const totalSleepHours = sleepData.samples?.reduce((acc: number, curr: any) => {
        const diff = new Date(curr.endDate).getTime() - new Date(curr.startDate).getTime();
        return acc + diff / 3600000;
      }, 0) || 0;
      
      setSleepHours(Math.round(totalSleepHours * 10) / 10);
      setIsAuthorized(true);
    } catch (error) {
      console.error("Error fetching health data", error);
      if (showError) alert("Kon geen health data ophalen");
    } finally {
      setIsLoading(false);
    }
  };

  return {
    steps,
    sleepHours,
    isAuthorized,
    isLoading,
    requestPermissions,
    fetchData
  };
}
