/**
 * Kịch bản trò chuyện với cô Mia (tự viết theo chủ đề Unit 1–9). Câu hỏi và câu trả lời mẫu cố định, không do AI nghĩ ra.
 * keys: từ khóa để biết bé trả lời đúng ý; says: các câu trả lời mẫu (cũng là nút chọn khi máy không nghe được).
 */
export type ChatQ = {topic: string; ask: string; vi: string; pic: string; keys: string[] | 'any'; says: string[]; vocab: string[]};

const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'pink', 'purple', 'black', 'white', 'brown', 'gray', 'grey'];
const NUMS = ['one', 'two', 'three', 'four', 'for', 'five', 'six', 'seven', 'eight', 'nine', 'ten', ...'2345678910'.split('')];

export const CHAT: Record<1 | 2, ChatQ[]> = {
  1: [
    {topic: 'hello', ask: 'What’s your name?', vi: 'Con tên là gì?', pic: '🙋', keys: 'any', says: ['My name’s Na.', 'I’m Bin.', 'My name’s Mai.'], vocab: ['name', 'hello']},
    {topic: 'hello', ask: 'How old are you?', vi: 'Con mấy tuổi?', pic: '🎂', keys: ['five', 'six', 'seven', 'eight', '5', '6', '7', '8'], says: ['I’m six.', 'I’m six years old.', 'I’m seven.'], vocab: ['six', 'seven', 'years', 'old']},
    {topic: 'color', ask: 'What color do you like?', vi: 'Con thích màu gì?', pic: '🎨', keys: COLORS, says: ['I like red.', 'I like blue.', 'I like green.'], vocab: COLORS},
    {topic: 'class', ask: 'Do you have a pencil?', vi: 'Con có bút chì không?', pic: '✏️', keys: ['yes', 'no', 'pencil', 'yeah'], says: ['Yes, I do.', 'No, I don’t.', 'I have a pencil.'], vocab: ['pencil', 'pen', 'book', 'bag', 'ruler', 'eraser']},
    {topic: 'family', ask: 'How many people are there in your family?', vi: 'Nhà con có mấy người?', pic: '👨‍👩‍👧', keys: NUMS, says: ['Three.', 'There are four people.', 'Five people.'], vocab: ['people', 'family', 'mother', 'father', 'brother', 'sister']},
    {topic: 'house', ask: 'Where do you sleep?', vi: 'Con ngủ ở đâu?', pic: '🛏️', keys: ['bed', 'bedroom', 'room'], says: ['I sleep in the bedroom.', 'In my bed.', 'In the bedroom.'], vocab: ['sleep', 'bed', 'bedroom', 'kitchen', 'house', 'room']},
  ],
  2: [
    {topic: 'clothes', ask: 'What are you wearing today?', vi: 'Hôm nay con mặc gì?', pic: '👕', keys: ['shirt', 'dress', 'pants', 'skirt', 'jacket', 'hat', 'socks', 'shoes', 'shorts', 'gloves', 't shirt', 'tshirt', ...COLORS], says: ['I’m wearing a T-shirt.', 'I’m wearing pants.', 'I’m wearing a dress.'], vocab: ['wearing', 'shirt', 'dress', 'pants', 'skirt', 'jacket', 'hat', 'socks', 'shoes', 'gloves', ...COLORS]},
    {topic: 'toys', ask: 'What’s your favorite toy?', vi: 'Đồ chơi con thích nhất là gì?', pic: '🧸', keys: ['ball', 'bike', 'car', 'drum', 'game', 'kite', 'truck', 'puppet', 'top', 'train', 'doll', 'puzzle', 'robot', 'teddy', 'bear'], says: ['My favorite toy is a robot.', 'I like my teddy bear.', 'I like cars.'], vocab: ['toy', 'ball', 'bike', 'car', 'drum', 'game', 'kite', 'truck', 'puppet', 'top', 'train', 'doll', 'puzzle', 'robot', 'teddy', 'bear']},
    {topic: 'body', ask: 'Can you jump?', vi: 'Con có nhảy được không?', pic: '🤸', keys: ['yes', 'no', 'can', 'yeah', 'jump'], says: ['Yes, I can.', 'No, I can’t.', 'I can jump.'], vocab: ['jump', 'run', 'walk', 'swim', 'climb', 'strong']},
    {topic: 'food', ask: 'What do you like to eat?', vi: 'Con thích ăn gì?', pic: '🍌', keys: ['apple', 'banana', 'cookie', 'chicken', 'egg', 'fish', 'orange', 'pizza', 'rice', 'salad', 'sandwich', 'soup', 'milk', 'juice', 'water', 'tea', 'noodle', 'bread', 'cake', 'mango'], says: ['I like rice.', 'I like bananas.', 'I like pizza.'], vocab: ['eat', 'apple', 'banana', 'cookie', 'chicken', 'egg', 'fish', 'orange', 'pizza', 'rice', 'salad', 'sandwich', 'soup', 'milk', 'water', 'tea', 'juice']},
    {topic: 'animals', ask: 'What animal do you like?', vi: 'Con thích con vật nào?', pic: '🐶', keys: ['cat', 'chicken', 'cow', 'dog', 'donkey', 'duck', 'frog', 'goat', 'horse', 'rabbit', 'sheep', 'turtle', 'bird', 'fish', 'pig', 'elephant', 'monkey', 'tiger', 'lion'], says: ['I like cats.', 'I like ducks.', 'I like dogs.'], vocab: ['animal', 'cat', 'chicken', 'cow', 'dog', 'donkey', 'duck', 'frog', 'goat', 'horse', 'rabbit', 'sheep', 'turtle', 'fly', 'swim', 'jump']},
  ],
};

/** Lời đáp soạn sẵn khi cô AI không viết được. */
export const CANNED = ['Very good!', 'Nice!', 'Great job!', 'I like that!', 'Wow, cool!'];
/** Bé trả lời lệch ý lần đầu: cho thử lại. Lần hai vẫn lệch: động viên rồi đi tiếp. */
export const RETRY = ['Good try! Let’s say it again.', 'Nice try! Say it again.'];
export const MOVE_ON = ['Nice try! Let’s go on.', 'Good try! Next question.'];
