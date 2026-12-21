import { useSyncExternalStore } from "react";
import { cfg, mutateCfg } from "./config";
import { IN_TAURI } from "./native";

export type { Language } from "./language";
import type { Language } from "./language";
const listeners = new Set<() => void>();
const ru: Record<string, string> = {
  "Search includes sounds in this collection’s packs.": "Поиск также охватывает звуки в наборах коллекции.", "Searching packs...": "Ищем в наборах...", "Some packs couldn't be searched. Try again.": "Не удалось найти звуки в некоторых наборах. Попробуйте ещё раз.",
  "Search favorites": "Поиск в избранном", "Search favorites...": "Поиск в избранном...", "Search includes sounds in your favorite packs.": "Поиск также охватывает звуки в избранных наборах.", "Searching favorite packs...": "Ищем в избранных наборах...", "Some favorite packs couldn't be searched. Try again.": "Не удалось найти звуки в некоторых наборах. Попробуйте ещё раз.", "No matching favorites.": "Ничего не найдено в избранном.", "Search collections": "Поиск в коллекциях", "Search collections...": "Поиск коллекций...", "Search this collection...": "Поиск в коллекции...", "No matching sounds.": "Звуки не найдены.", "No matching packs.": "Наборы не найдены.", "No matching collections.": "Коллекции не найдены.", "Downloads in progress": "Идут загрузки",
  "Downloads you start will appear here.": "Здесь появятся начатые загрузки.", "Create a collection to keep sounds and packs together.": "Создайте коллекцию, чтобы собрать звуки и наборы вместе.",
  "Download status": "Статус загрузок", "Active": "Активные", "Completed": "Завершённые", "No active downloads.": "Нет активных загрузок.", "No completed downloads yet.": "Завершённых загрузок пока нет.",
  "Collections": "Коллекции", "Add to collection": "Добавить в коллекцию", "Couldn't save collection": "Не удалось сохранить коллекцию", "Create a collection first.": "Сначала создайте коллекцию.",
  "Collection name": "Название коллекции", "Name your collection": "Название коллекции", "Create": "Создать", "Rename collection": "Переименовать коллекцию", "Delete collection": "Удалить коллекцию", "Delete this collection? Saved audio and favorites will remain.": "Удалить коллекцию? Сохранённые файлы и избранное останутся на месте.",
  "Remove from collection": "Убрать из коллекции", "No sounds in this collection.": "В коллекции пока нет звуков.", "No packs in this collection.": "В коллекции пока нет наборов.", "No collections yet.": "Пока нет коллекций.", "Organize sounds and packs on this device.": "Собирайте звуки и наборы на этом устройстве.", "sounds": "звуков", "packs": "наборов",
  "Select sound": "Выбрать звук", "Select page": "Выбрать на странице", "Selected": "Выбрано", "Download selected": "Скачать выбранное", "Clear selection": "Снять выделение", "Selected sounds added to downloads": "Выбранные звуки добавлены в загрузки", "Couldn't add all selected sounds": "Не удалось добавить все выбранные звуки",
  "Back": "Назад", "Couldn't open this creator.": "Не удалось открыть страницу автора.", "Packs by this creator": "Наборы этого автора", "Couldn't load this creator's packs.": "Не удалось загрузить наборы автора.", "No packs found.": "Наборы не найдены.", "Only the first 100 pages are available.": "Доступны только первые 100 страниц.", "Pause all": "Приостановить все", "Resume all": "Продолжить все",

  "Sounds": "Звуки", "Packs": "Наборы", "Favorites": "Избранное", "Downloads": "Загрузки", "Library": "Библиотека",
  "Language": "Язык", "English": "English", "Russian": "Русский", "Settings": "Настройки", "Welcome to Splicedd": "Добро пожаловать в Splicedd", "Fork by": "Форк:",
  "Adjust how Splicedd stores and downloads samples.": "Настройте загрузку и хранение сэмплов.",
  "Tell Splicedd where to keep your samples and you're good to go.": "Укажите папку для сэмплов, чтобы начать работу.",
  "Save location": "Папка для сохранения", "Individual samples and packs are saved here. Drags into your DAW read from this folder.": "Здесь сохраняются звуки и наборы. При перетаскивании в DAW используются файлы из этой папки.",
  "Browse": "Обзор", "Simultaneous downloads": "Одновременные загрузки", "Limit concurrent sample transfers across all packs. Running downloads finish when the limit is lowered.": "Ограничение одновременной загрузки и обработки сэмплов. При уменьшении лимита текущие загрузки завершатся.",
  "Audio format": "Формат аудио", "MP3 keeps the original preview. WAV, FLAC and WavPack use the selected processing mode.": "MP3 сохраняет исходное превью. WAV, FLAC и WavPack используют выбранный режим обработки.",
  "Compression": "Сжатие", "All presets are lossless. Smaller files take longer to encode.": "Все варианты сжимают без потерь. Для меньшего файла требуется больше времени.",
  "Fast": "Быстро", "Balanced": "Баланс", "Smaller file": "Меньший размер", "Processing": "Обработка",
  "Accurate": "Точный", "Classic (No Trim)": "Классический (без обрезки)", "Classic (Trimmed)": "Классический (с обрезкой)",
  "Get as close as possible to the timing, level, and attack of the original sample.": "Старается приблизить время, громкость и атаку к исходному сэмплу.",
  "Save samples exactly as they were decoded, including the delay they start with.": "Сохраняет декодированный звук вместе с задержкой в начале.",
  "Save samples as they were decoded, but remove the delay they start with.": "Сохраняет декодированный звук, убирая задержку в начале.",
  "Check for updates": "Проверять обновления", "Ask to update when a new version of Splicedd is available.": "Сообщать о выходе новой версии Splicedd.", "Enable update checks": "Включить проверку обновлений",
  "Get started": "Начать", "Report an issue": "Сообщить об ошибке", "Made with love by": "Создано с любовью:",
  "Clear search": "Очистить поиск", "Loading results...": "Загрузка результатов...", "Sort by": "Сортировка", "Most relevant": "По соответствию", "Most popular": "По популярности", "Most recent": "Сначала новые", "Random": "Случайно",
  "Scale": "Лад", "Instruments": "Инструменты", "Genres": "Жанры", "Key": "Тональность", "Type": "Тип", "Any": "Любой", "One-Shots": "One-shots", "One-shots": "One-shots", "Loops": "Loops",
  "Show all tags": "Показать все теги", "Show fewer tags": "Свернуть теги", "Show all genres": "Показать все жанры", "Show fewer genres": "Свернуть жанры", "Filtering by pack": "Фильтр по набору",
  "Sample folder not found": "Папка для сохранения не найдена", "Downloads and drag-and-drop need an existing folder. Choose one in Settings.": "Для загрузки и перетаскивания нужна существующая папка. Выберите её в настройках.", "Open settings": "Открыть настройки",
  "Something went wrong while searching.": "Не удалось выполнить поиск.", "Looking for samples...": "Ищем сэмплы...", "Looking for packs...": "Ищем наборы...", "Couldn't find anything. Try changing your query and filters.": "Ничего не найдено. Измените запрос или фильтры.", "Couldn't find any packs. Try changing your query and genres.": "Наборы не найдены. Измените запрос или жанры.",
  "Clear": "Очистить", "Save": "Сохранить", "Range": "Диапазон", "Exact": "Точно", "Min": "Мин.", "Max": "Макс.", "BPM filter type": "Тип фильтра BPM", "BPM range": "Диапазон BPM", "Minimum BPM": "Минимальный BPM", "Maximum BPM": "Максимальный BPM", "Exact BPM": "Точный BPM", "Major": "Major", "Minor": "Minor", "Make relative": "Параллельная тональность",
  "Click to show samples from this pack": "Показать звуки из этого набора", "Loading sample...": "Загрузка сэмпла...", "Duration": "Длительность", "Tempo": "Темп", "Add to downloads": "Добавить в загрузки", "Seek within sample": "Перемотка сэмпла", "Sample actions": "Действия с сэмплом",
  "Couldn't play this sample": "Не удалось воспроизвести сэмпл", "Sample ready": "Сэмпл готов", "Couldn't prepare this sample": "Не удалось подготовить сэмпл", "Can't drag this sample": "Не удалось перетащить сэмпл", "Couldn't download this sample": "Не удалось скачать сэмпл", "Sample downloaded": "Сэмпл скачан", "Added to downloads": "Добавлено в загрузки", "Already in the queue": "Уже в очереди", "Couldn't add download": "Не удалось добавить загрузку", "Couldn't save favorites": "Не удалось сохранить избранное",
  "Entire pack": "Весь набор", "Loops only": "Только loops", "One-shots only": "Только one-shots", "Downloaded": "Скачано", "Paused": "На паузе", "Queued": "В очереди", "Download": "Скачать", "Retry": "Повторить", "Incomplete": "Не завершено", "Failed": "Ошибка", "Cancelled": "Отменено", "Waiting in queue": "Ожидает в очереди", "Loading pack…": "Загрузка набора…", "Sound": "Звук",
  "Your downloads will appear here. Choose a pack to add it to the queue.": "Загрузки появятся здесь. Добавьте звук или набор в очередь.", "Queue": "Очередь", "History": "История", "Removing history keeps downloaded files.": "Очистка истории не удаляет файлы.", "Clear history": "Очистить историю",
  "Sounds and packs saved on this device.": "Звуки и наборы, сохранённые в избранное на этом устройстве.", "Favorite type": "Тип избранного", "No favorite sounds yet. Use the heart to save them here.": "Здесь пока нет избранных звуков. Добавляйте их с помощью сердечка.", "No favorite packs yet. Use the heart to save them here.": "Здесь пока нет избранных наборов. Добавляйте их с помощью сердечка.", "Add to favorites": "В избранное", "Remove from favorites": "Убрать из избранного",
  "Update available": "Доступно обновление", "Skip this version": "Пропустить эту версию", "Later": "Позже", "Open release page": "Открыть страницу релиза", "Don't ask about updates again": "Больше не предлагать обновления", "Version": "Версия", "No release notes were provided.": "Описание обновления отсутствует.", "Couldn't open the release page:": "Не удалось открыть страницу релиза:",
  "Search packs": "Поиск наборов", "Search sounds": "Поиск звуков", "Search packs...": "Поиск наборов...", "Search sounds...": "Поиск звуков...", "Go back to packs": "Вернуться к наборам", "Stop filtering by": "Убрать фильтр по набору", "Download options": "Варианты загрузки",
  "Please try again.": "Попробуйте ещё раз.", "It has finished downloading. Drag it again to use it.": "Загрузка завершена. Перетащите сэмпл ещё раз.", "Please try dragging it again.": "Попробуйте перетащить сэмпл ещё раз.",
  "Choose an existing sample folder in the settings to drag samples into your DAW.": "Выберите папку для сохранения в настройках, чтобы перетаскивать звуки в DAW.",
  "The path to your sample folder is too long for Windows. Choose a shorter one in the settings.": "Путь к папке сэмплов слишком длинный для Windows. Выберите более короткий путь в настройках.",
  "Please try again, or choose another folder.": "Попробуйте ещё раз или выберите другую папку.", "Download sample": "Скачать сэмпл", "Show samples from": "Показать звуки из набора", "Stop playback": "Остановить воспроизведение", "Cancel playback": "Отменить воспроизведение", "Play sample": "Воспроизвести сэмпл", "loop": "loop", "one-shot": "one-shot",
  "Choose a sample folder in Settings first.": "Сначала выберите папку для сохранения в настройках.", "The sample folder no longer exists. Choose a folder in Settings.": "Папка для сохранения больше не существует. Выберите другую папку в настройках.", "Choose an existing sample folder in Settings first.": "Сначала выберите существующую папку для сохранения в настройках.", "No samples found in this pack.": "В этом наборе нет звуков.", "Some downloaded files are missing. Retry to restore them.": "Некоторые загруженные файлы отсутствуют. Повторите загрузку.", "The sample has no preview": "У сэмпла нет превью"
  , "processed": "обработано", "saved": "сохранено", "already present": "уже было", "failed": "ошибок", "Downloading": "Загрузка", "Move up": "Переместить вверх", "Move down": "Переместить вниз", "Pause": "Приостановить", "Resume": "Продолжить", "Cancel": "Отменить", "Remove from queue": "Убрать из очереди", "Remove from history": "Убрать из истории"
  , "Splice returned an empty response.": "Splice вернул пустой ответ.", "Splice search timed out (the helper may still be loading).": "Время поиска истекло (вспомогательный модуль может ещё загружаться).", "Splice search failed": "Ошибка поиска Splice"
  , "Close": "Закрыть", "Choose where to save files": "Выберите папку для сохранения", "Choose the app language.": "Выберите язык приложения.", "Appearance": "Оформление", "Choose a theme or follow your system settings.": "Выберите тему или используйте настройки системы.", "System": "Как в системе", "Light": "Светлая", "Dark": "Тёмная"
  , "Download failed. Please try again.": "Не удалось скачать. Попробуйте ещё раз."
};

export function t(text: string): string {
  if (cfg().language != "ru") return text;
  if (ru[text]) return ru[text];
  const http = /^Splice returned HTTP (\d+)$/.exec(text);
  if (http) return `Splice вернул HTTP ${http[1]}`;
  const page = /^Splice returned page (\d+) instead of (\d+)$/.exec(text);
  if (page) return `Splice вернул страницу ${page[1]} вместо ${page[2]}`;
  const count = /^Splice returned only (\d+) of (\d+) samples$/.exec(text);
  if (count) return `Splice вернул только ${count[1]} из ${count[2]} сэмплов`;
  return text;
}
export function isRussian() { return cfg().language == "ru"; }
export function friendlyDownloadError(error: string) {
  const actionable = ["Choose a sample folder in Settings first.", "The sample folder no longer exists. Choose a folder in Settings.",
    "Choose an existing sample folder in Settings first.", "No samples found in this pack.",
    "Some downloaded files are missing. Retry to restore them.", "The sample has no preview"];
  return t(actionable.includes(error) ? error : "Download failed. Please try again.");
}
export function useLanguage() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => cfg().language);
}
export async function setLanguage(language: Language) {
  const saving = mutateCfg({ language });
  if (!IN_TAURI) try { localStorage.setItem("splicedd-language", language); } catch { /* preview only */ }
  document.documentElement.lang = language;
  for (const listener of listeners) listener();
  await saving;
}
