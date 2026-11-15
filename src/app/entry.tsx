import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { DailyEntryForm } from '../components/DailyEntryForm';
import { AppText, Badge, ScreenHeader } from '../components/ui';
import { Palette, Radius, Elevation } from '../constants/theme';
import { StorageService } from '../services/storageService';
import { todayIso, shiftIso, dayShort, dayNum } from '../lib/dates';

export default function EntryScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const todayStr = todayIso();
  const [selectedDate, setSelectedDate] = useState<string>(params.date ?? todayStr);
  const [loggedDates, setLoggedDates] = useState<Set<string>>(new Set());

  const loadLogged = useCallback(async () => {
    const all = await StorageService.getAllDailyLogs();
    setLoggedDates(new Set(Object.keys(all)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLogged();
      // Ouverture avec une date précise (calendrier, menu +), puis on consomme le paramètre :
      // une nouvelle ouverture sur la même date doit à nouveau sélectionner ce jour
      if (params.date) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(params.date)) setSelectedDate(params.date);
        router.setParams({ date: undefined });
      }
    }, [loadLogged, params.date])
  );

  const isToday = selectedDate === todayStr;
  const strip = Array.from({ length: 7 }).map((_, i) => shiftIso(selectedDate, i - 3));

  const header = (
    <View style={styles.strip}>
      <Pressable
        style={styles.arrow}
        onPress={() => setSelectedDate(shiftIso(selectedDate, -1))}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Jour précédent">
        <ChevronLeft size={18} color={Palette.text} />
      </Pressable>
      {strip.map((d) => {
        const active = d === selectedDate;
        return (
          <Pressable
            key={d}
            onPress={() => setSelectedDate(d)}
            style={[styles.stripDay, active && styles.stripDayActive]}>
            <AppText variant="labelSm" color={active ? Palette.lime : Palette.textMuted}>
              {dayShort(d)}
            </AppText>
            <AppText variant="labelMd" color={active ? '#FFFFFF' : Palette.text}>
              {dayNum(d)}
            </AppText>
            <View
              style={[
                styles.loggedDot,
                { backgroundColor: loggedDates.has(d) ? (active ? Palette.lime : Palette.primary) : 'transparent' },
              ]}
            />
          </Pressable>
        );
      })}
      <Pressable
        style={styles.arrow}
        onPress={() => setSelectedDate(shiftIso(selectedDate, 1))}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Jour suivant">
        <ChevronRight size={18} color={Palette.text} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Journal"
        right={
          isToday ? undefined : (
            <Pressable onPress={() => setSelectedDate(todayStr)} hitSlop={8} accessibilityRole="button">
              <Badge label="Revenir à aujourd'hui" />
            </Pressable>
          )
        }
      />
      <DailyEntryForm
        key={selectedDate}
        selectedDate={selectedDate}
        header={header}
        onSaved={() => {
          loadLogged();
          // Après enregistrement : calendrier en vue jour sur la journée saisie
          router.navigate({ pathname: '/calendar', params: { date: selectedDate } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.canvas },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripDay: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: Radius.full,
    backgroundColor: Palette.card,
    gap: 2,
  },
  stripDayActive: { backgroundColor: Palette.obsidian, ...Elevation.dark },
  loggedDot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
});
