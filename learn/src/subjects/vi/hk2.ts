/**
 * Tiếng Việt 1 tập hai (Kết nối tri thức): 8 chủ đề. Tên chủ đề và các vần ôn theo mục lục, trang sách.
 * Bài đọc, câu hỏi, câu điền từ dưới đây do trang TỰ SOẠN theo cùng chủ đề (không chép văn bản trong sách).
 */

export type Ask = {q: string; right: string; wrong: string[]};
export type Passage = {title: string; text: string; asks: Ask[]};
export type Fill = {before: string; after: string; right: string; wrong: string[]};
export type RimeWord = {w: string; rime: string; pic?: string};
export type Topic = {n: number; name: string; icon: string; lessons: string[]; rimes: RimeWord[]; passages: Passage[]; fills: Fill[]};

const A = (q: string, right: string, ...wrong: string[]): Ask => ({q, right, wrong});
const F = (sentence: string, right: string, ...wrong: string[]): Fill => {
  const [before, after] = sentence.split('…');
  return {before: before.trim(), after: after.trim(), right, wrong};
};

export const TOPICS: Topic[] = [
  {
    n: 1,
    name: 'Tôi và các bạn',
    icon: '🧒',
    lessons: ['Tôi là học sinh lớp 1', 'Đôi tai xấu xí', 'Bạn của gió', 'Giải thưởng tình bạn', 'Sinh nhật của voi con'],
    rimes: [
      {w: 'khuấy', rime: 'uây', pic: '🥄'},
      {w: 'ngoe nguẩy', rime: 'uây'},
      {w: 'áo choàng', rime: 'oang', pic: '🧥'},
      {w: 'hoảng sợ', rime: 'oang'},
      {w: 'xe buýt', rime: 'uyt', pic: '🚌'},
      {w: 'huýt sáo', rime: 'uyt'},
      {w: 'loằng ngoằng', rime: 'oăng'},
      {w: 'khoác áo', rime: 'oac'},
      {w: 'kế hoạch', rime: 'oach'},
      {w: 'ngoạm', rime: 'oam'},
      {w: 'dấu ngoặc', rime: 'oăc'},
      {w: 'oái oăm', rime: 'oăm'},
      {w: 'huơ vòi', rime: 'uơ', pic: '🐘'},
    ],
    passages: [
      {
        title: 'Bạn mới của Na',
        text: 'Na vào lớp Một. Ngày đầu, Na ngồi cạnh bạn Bình. Bình cho Na mượn hộp bút chì màu. Giờ ra chơi, hai bạn cùng nhảy dây.\nVề nhà, Na khoe với mẹ: "Con có bạn mới rồi, mẹ ạ!" Mẹ cười, xoa đầu Na.',
        asks: [A('Na ngồi cạnh bạn nào?', 'Bạn Bình', 'Bạn Hà', 'Bạn Nam'), A('Bình cho Na mượn gì?', 'Hộp bút chì màu', 'Quyển vở', 'Cái thước'), A('Giờ ra chơi, hai bạn làm gì?', 'Nhảy dây', 'Đá bóng', 'Đọc truyện')],
      },
      {
        title: 'Sóc con và mèo con',
        text: 'Sóc con trèo cây hái hạt dẻ. Chẳng may sóc trượt chân, ngã xuống bụi cỏ. Mèo con thấy vậy liền chạy tới đỡ sóc dậy.\nSóc cảm ơn mèo và mời mèo cùng ăn bánh. Từ đó, sóc và mèo là đôi bạn thân.',
        asks: [A('Sóc con trèo cây làm gì?', 'Hái hạt dẻ', 'Bắt chim', 'Ngủ trưa'), A('Ai đỡ sóc dậy?', 'Mèo con', 'Thỏ con', 'Gấu con'), A('Sóc làm gì để cảm ơn mèo?', 'Mời mèo cùng ăn bánh', 'Tặng mèo quả bóng', 'Hát cho mèo nghe')],
      },
    ],
    fills: [
      F('Bạn bè phải biết … nhau.', 'giúp đỡ', 'trêu chọc', 'giận dỗi'),
      F('Nam … chào các bạn mới.', 'vui vẻ', 'buồn bã', 'sợ hãi'),
      F('Sinh nhật bạn, em tặng bạn một …', 'tấm thiệp', 'cơn mưa', 'cái cây cao'),
    ],
  },
  {
    n: 2,
    name: 'Mái ấm gia đình',
    icon: '🏠',
    lessons: ['Nụ hôn trên bàn tay', 'Làm anh', 'Cả nhà đi chơi núi', 'Quạt cho bà ngủ', 'Bữa cơm gia đình', 'Ngôi nhà'],
    rimes: [
      {w: 'đêm khuya', rime: 'uya', pic: '🌃'},
      {w: 'tuýp kem', rime: 'uyp', pic: '🪥'},
      {w: 'phụ huynh', rime: 'uynh'},
      {w: 'huỳnh huỵch', rime: 'uych'},
      {w: 'ngã uỵch', rime: 'uych'},
      {w: 'khúc khuỷu', rime: 'uyu'},
      {w: 'cái xoong', rime: 'oong', pic: '🥘'},
      {w: 'boong tàu', rime: 'oong', pic: '🚢'},
    ],
    passages: [
      {
        title: 'Bữa tối nhà Bin',
        text: 'Tối nào cả nhà Bin cũng ăn cơm cùng nhau. Bố nấu canh, mẹ rán cá, Bin xếp bát đũa lên bàn. Bà khen Bin ngoan.\nĂn xong, cả nhà ngồi xem ảnh cũ. Ai cũng cười vui vẻ.',
        asks: [A('Bin làm việc gì?', 'Xếp bát đũa', 'Nấu canh', 'Rán cá'), A('Ai khen Bin ngoan?', 'Bà', 'Ông', 'Chị'), A('Ăn xong, cả nhà làm gì?', 'Xem ảnh cũ', 'Đi chợ', 'Đi ngủ ngay')],
      },
      {
        title: 'Em bé của Mai',
        text: 'Nhà Mai có em bé mới. Em nhỏ xíu, ngủ suốt ngày. Mai đi nhẹ, nói khẽ để em ngủ ngon. Khi em khóc, Mai hát ru em.\nBố bảo: "Mai làm chị giỏi quá!" Mai thấy mình đã lớn hơn.',
        asks: [A('Vì sao Mai đi nhẹ, nói khẽ?', 'Để em ngủ ngon', 'Vì Mai mệt', 'Vì trời tối'), A('Khi em khóc, Mai làm gì?', 'Hát ru em', 'Đi chơi', 'Bịt tai lại'), A('Bố khen Mai thế nào?', 'Làm chị giỏi quá', 'Học bài chăm', 'Chạy rất nhanh')],
      },
    ],
    fills: [
      F('Em … mẹ quét nhà.', 'giúp', 'giận', 'trốn'),
      F('Ông bà rất … các cháu.', 'yêu thương', 'ồn ào', 'chậm chạp'),
      F('Cả nhà ngồi … bên mâm cơm.', 'quây quần', 'chạy nhảy', 'cãi nhau'),
    ],
  },
  {
    n: 3,
    name: 'Mái trường mến yêu',
    icon: '🏫',
    lessons: ['Tôi đi học', 'Đi học', 'Hoa yêu thương', 'Cây bàng và lớp học', 'Bác trống trường', 'Giờ ra chơi'],
    rimes: [
      {w: 'cái yếm', rime: 'yêm'},
      {w: 'xoay tròn', rime: 'oay', pic: '🌀'},
      {w: 'loay hoay', rime: 'oay'},
      {w: 'cái kẻng', rime: 'eng', pic: '🔔'},
      {w: 'leng keng', rime: 'eng'},
      {w: 'xà beng', rime: 'eng'},
    ],
    passages: [
      {
        title: 'Sân trường buổi sáng',
        text: 'Sân trường em có cây phượng già. Sáng sớm, chim sẻ ríu rít trên cành. Các bạn đến lớp, lễ phép chào cô rồi xếp hàng ngay ngắn.\nTiếng trống vang lên. Giờ học bắt đầu.',
        asks: [A('Sân trường có cây gì?', 'Cây phượng', 'Cây bàng', 'Cây xoài'), A('Sáng sớm, chim sẻ làm gì?', 'Ríu rít trên cành', 'Bay về tổ', 'Tắm ở hồ'), A('Khi nào giờ học bắt đầu?', 'Khi tiếng trống vang lên', 'Khi mặt trời lặn', 'Khi mẹ gọi')],
      },
      {
        title: 'Tủ sách lớp em',
        text: 'Góc lớp em có một tủ sách nhỏ. Bạn nào cũng mang tới một quyển truyện. Giờ ra chơi, chúng em ngồi đọc truyện cho nhau nghe.\nCô dặn: "Đọc xong, các con nhớ cất sách lên giá nhé."',
        asks: [A('Tủ sách ở đâu?', 'Ở góc lớp', 'Ở sân trường', 'Ở nhà bếp'), A('Các bạn mang tới gì?', 'Quyển truyện', 'Đồ chơi', 'Bánh kẹo'), A('Cô dặn điều gì?', 'Cất sách lên giá', 'Về nhà sớm', 'Mặc áo ấm')],
      },
    ],
    fills: [
      F('Em … chào thầy cô.', 'lễ phép', 'ồn ào', 'lười biếng'),
      F('Giờ ra chơi, các bạn … dây.', 'nhảy', 'ngủ', 'nấu'),
      F('Em giữ gìn sách vở … sẽ.', 'sạch', 'bẩn', 'rách'),
    ],
  },
  {
    n: 4,
    name: 'Điều em cần biết',
    icon: '🚦',
    lessons: ['Rửa tay trước khi ăn', 'Lời chào đi trước', 'Khi mẹ vắng nhà', 'Nếu không may bị lạc', 'Đèn giao thông'],
    rimes: [
      {w: 'khoanh tay', rime: 'oanh', pic: '🙇'},
      {w: 'loanh quanh', rime: 'oanh'},
      {w: 'doanh trại', rime: 'oanh'},
    ],
    passages: [
      {
        title: 'Qua đường',
        text: 'Mỗi sáng, mẹ đưa Tí đi học. Đến ngã tư, mẹ dặn: "Đèn đỏ thì dừng lại. Đèn xanh mới được đi."\nTí nắm chặt tay mẹ, đi trên vạch kẻ trắng. Tí luôn nhớ lời mẹ dặn.',
        asks: [A('Đèn đỏ thì phải làm gì?', 'Dừng lại', 'Đi thật nhanh', 'Chạy qua'), A('Tí đi qua đường ở đâu?', 'Trên vạch kẻ trắng', 'Giữa dòng xe', 'Trên bãi cỏ'), A('Ai đưa Tí đi học?', 'Mẹ', 'Bố', 'Anh')],
      },
      {
        title: 'Đánh răng',
        text: 'Tối nào, trước khi đi ngủ, Na cũng đánh răng. Na chải mặt trong, mặt ngoài, rồi súc miệng bằng nước sạch.\nBác sĩ khen răng Na trắng và chắc. Na không ăn kẹo vào buổi tối.',
        asks: [A('Na đánh răng lúc nào?', 'Trước khi đi ngủ', 'Lúc ăn cơm', 'Lúc đi học'), A('Ai khen răng Na?', 'Bác sĩ', 'Cô giáo', 'Bà'), A('Buổi tối Na không ăn gì?', 'Kẹo', 'Cơm', 'Rau')],
      },
    ],
    fills: [
      F('Em rửa tay bằng … trước khi ăn.', 'xà phòng', 'đất cát', 'nước mắt'),
      F('Khi mẹ vắng nhà, em không … cho người lạ.', 'mở cửa', 'chào hỏi', 'ngủ trưa'),
      F('Đèn … báo hiệu được đi.', 'xanh', 'đỏ', 'tắt'),
    ],
  },
  {
    n: 5,
    name: 'Bài học từ cuộc sống',
    icon: '🌱',
    lessons: ['Kiến và chim bồ câu', 'Câu chuyện của rễ', 'Câu hỏi của sói', 'Chú bé chăn cừu', 'Tiếng vọng của núi'],
    rimes: [],
    passages: [
      {
        title: 'Hạt đậu nhỏ',
        text: 'Bé gieo một hạt đậu vào chậu đất. Ngày nào bé cũng tưới nước. Ba hôm sau, hạt đậu nảy mầm. Mầm lớn dần thành cây non xanh mướt.\nBé hiểu: muốn cây lớn thì phải chăm sóc mỗi ngày.',
        asks: [A('Bé gieo hạt gì?', 'Hạt đậu', 'Hạt bí', 'Hạt ngô'), A('Mấy hôm sau hạt nảy mầm?', 'Ba hôm', 'Hai hôm', 'Năm hôm'), A('Bé hiểu ra điều gì?', 'Phải chăm sóc cây mỗi ngày', 'Cây tự lớn', 'Không cần tưới cây')],
      },
      {
        title: 'Đàn kiến tha mồi',
        text: 'Một chú kiến tìm được miếng mồi to. Mồi nặng quá, chú kéo mãi không nổi. Cả đàn kiến liền xúm lại, con kéo, con đẩy.\nChẳng mấy chốc, miếng mồi đã về tới tổ.',
        asks: [A('Vì sao chú kiến kéo mãi không nổi?', 'Vì mồi nặng quá', 'Vì chú buồn ngủ', 'Vì trời mưa'), A('Cả đàn kiến làm gì?', 'Xúm lại kéo, đẩy', 'Bỏ đi chơi', 'Đứng nhìn'), A('Câu chuyện khuyên em điều gì?', 'Đoàn kết, giúp nhau', 'Đi chơi thật xa', 'Ăn thật nhiều')],
      },
    ],
    fills: [
      F('Em luôn nói … , không nói dối.', 'thật', 'to', 'nhanh'),
      F('Được bạn giúp, em nói lời … .', 'cảm ơn', 'tạm biệt', 'chúc mừng'),
      F('Làm sai, em biết nói lời … .', 'xin lỗi', 'cảm ơn', 'chúc ngủ ngon'),
    ],
  },
  {
    n: 6,
    name: 'Thiên nhiên kì thú',
    icon: '🌈',
    lessons: ['Loài chim của biển cả', 'Bảy sắc cầu vồng', 'Chúa tể rừng xanh', 'Cuộc thi tài năng rừng xanh', 'Cây liễu dẻo dai'],
    rimes: [
      {w: 'chim yểng', rime: 'yêng', pic: '🐦'},
      {w: 'ngoao ngoao', rime: 'oao', pic: '🐱'},
      {w: 'khoét lỗ', rime: 'oet'},
      {w: 'huênh hoang', rime: 'uênh'},
      {w: 'quần soóc', rime: 'ooc', pic: '🩳'},
      {w: 'rơ moóc', rime: 'ooc'},
    ],
    passages: [
      {
        title: 'Chú ong chăm chỉ',
        text: 'Ong bay khắp vườn tìm hoa. Ong hút mật rồi mang về tổ. Mật ong vừa ngọt vừa thơm.\nNhờ có ong bay từ hoa này sang hoa khác, cây mới kết thành quả.',
        asks: [A('Ong bay khắp vườn để tìm gì?', 'Tìm hoa', 'Tìm lá', 'Tìm sâu'), A('Mật ong thế nào?', 'Ngọt và thơm', 'Chua và cay', 'Đắng và mặn'), A('Nhờ có ong, cây thế nào?', 'Kết thành quả', 'Héo đi', 'Rụng hết lá')],
      },
      {
        title: 'Cá heo',
        text: 'Cá heo sống ở biển. Cá heo bơi rất nhanh và hay nhảy lên khỏi mặt nước. Cá heo thông minh, biết chơi bóng và làm xiếc.\nNhiều người yêu quý cá heo.',
        asks: [A('Cá heo sống ở đâu?', 'Ở biển', 'Ở rừng', 'Trên núi'), A('Cá heo biết làm gì?', 'Chơi bóng', 'Leo cây', 'Bay lượn'), A('Cá heo là con vật thế nào?', 'Thông minh', 'Lười biếng', 'Chậm chạp')],
      },
    ],
    fills: [
      F('Sau cơn mưa, trên trời có … .', 'cầu vồng', 'tuyết rơi', 'mặt trăng'),
      F('Con hổ sống ở … .', 'rừng', 'biển', 'nhà'),
      F('Chim bay … trên bầu trời.', 'lượn', 'bơi', 'bò'),
    ],
  },
  {
    n: 7,
    name: 'Thế giới trong mắt em',
    icon: '🌅',
    lessons: ['Tia nắng đi đâu?', 'Trong giấc mơ buổi sáng', 'Ngày mới bắt đầu', 'Hỏi mẹ', 'Những cánh cò', 'Buổi trưa hè', 'Hoa phượng'],
    rimes: [],
    passages: [
      {
        title: 'Chiều ở quê',
        text: 'Chiều ở quê thật yên bình. Đàn trâu thong thả về chuồng. Khói bếp bay lên từ mái nhà.\nBé ngồi ở hiên, ngắm ông mặt trời đỏ ối lặn sau rặng tre.',
        asks: [A('Đàn trâu làm gì?', 'Thong thả về chuồng', 'Chạy ra đồng', 'Tắm sông'), A('Bé ngồi ở đâu?', 'Ở hiên nhà', 'Trên ngọn cây', 'Trên xe'), A('Mặt trời lặn ở đâu?', 'Sau rặng tre', 'Dưới biển', 'Sau tòa nhà')],
      },
      {
        title: 'Giấc mơ của Bin',
        text: 'Đêm qua, Bin mơ mình bay lên trời. Bin chơi trốn tìm với các ngôi sao. Mặt trăng cho Bin ngồi lên vai.\nSáng ra, Bin kể cho mẹ nghe. Mẹ cười: "Giấc mơ của con đẹp quá!"',
        asks: [A('Bin mơ thấy mình làm gì?', 'Bay lên trời', 'Bơi dưới biển', 'Đi xe đạp'), A('Bin chơi trốn tìm với ai?', 'Các ngôi sao', 'Chú mèo', 'Bạn Nam'), A('Mẹ nói gì khi nghe Bin kể?', 'Giấc mơ của con đẹp quá', 'Con đi ngủ đi', 'Con ăn sáng đi')],
      },
    ],
    fills: [
      F('Buổi sáng, ông mặt trời … lên.', 'mọc', 'lặn', 'ngủ'),
      F('Mùa hè, hoa phượng nở … rực.', 'đỏ', 'trắng', 'tím'),
      F('Đêm đến, bầu trời có nhiều … .', 'ngôi sao', 'đám mây đen', 'cầu vồng'),
    ],
  },
  {
    n: 8,
    name: 'Đất nước và con người',
    icon: '🇻🇳',
    lessons: ['Cậu bé thông minh', 'Lính cứu hoả', 'Lớn lên bạn làm gì?', 'Ruộng bậc thang ở Sa Pa', 'Nhớ ơn', 'Du lịch biển Việt Nam'],
    rimes: [],
    passages: [
      {
        title: 'Chú bộ đội',
        text: 'Chú bộ đội canh giữ biên giới. Ngày mưa hay ngày nắng, chú vẫn đứng gác. Nhờ có các chú, mọi người được sống bình yên.\nBé vẽ tặng chú một lá cờ đỏ sao vàng.',
        asks: [A('Chú bộ đội làm gì?', 'Canh giữ biên giới', 'Bán hàng', 'Lái xe buýt'), A('Bé tặng chú gì?', 'Bức tranh lá cờ', 'Quả bóng', 'Cái mũ'), A('Nhờ có các chú, mọi người thế nào?', 'Sống bình yên', 'Buồn bã', 'Mệt mỏi')],
      },
      {
        title: 'Phố đèn lồng',
        text: 'Hội An có nhiều ngôi nhà cổ mái ngói nâu. Buổi tối, đèn lồng đủ màu sáng rực khắp phố.\nKhách du lịch ngồi thuyền trên sông, thả những ngọn đèn hoa xuống nước.',
        asks: [A('Nhà cổ ở Hội An có mái gì?', 'Mái ngói nâu', 'Mái tôn', 'Mái lá'), A('Buổi tối, phố thế nào?', 'Đèn lồng sáng rực', 'Tối om', 'Có tuyết rơi'), A('Khách du lịch thả gì xuống sông?', 'Đèn hoa', 'Quả bóng', 'Con cá')],
      },
    ],
    fills: [
      F('Chú lính cứu hoả dập tắt … .', 'đám cháy', 'bóng đèn', 'cơn mưa'),
      F('Bác nông dân trồng … trên ruộng.', 'lúa', 'nhà', 'xe'),
      F('Ăn quả nhớ người … cây.', 'trồng', 'chặt', 'leo'),
    ],
  },
];

/** Cặp chữ dễ lẫn (bài "Chọn chữ phù hợp"): từ và chữ cần điền. Từ tự chọn, thông dụng. */
export type Spell = {pair: [string, string]; rule?: string; words: {w: string; pic?: string}[]};
export const SPELL: Spell[] = [
  {pair: ['c', 'k'], rule: 'Viết k trước e, ê, i; còn lại viết c.', words: [{w: 'kéo', pic: '✂️'}, {w: 'kem', pic: '🍦'}, {w: 'kính', pic: '👓'}, {w: 'cá', pic: '🐟'}, {w: 'cua', pic: '🦀'}, {w: 'cốc', pic: '🥛'}, {w: 'kiến', pic: '🐜'}, {w: 'cây', pic: '🌳'}]},
  {pair: ['g', 'gh'], rule: 'Viết gh trước e, ê, i; còn lại viết g.', words: [{w: 'ghế', pic: '🪑'}, {w: 'gà', pic: '🐔'}, {w: 'gấu', pic: '🐻'}, {w: 'ghẹ', pic: '🦀'}, {w: 'gỗ', pic: '🪵'}, {w: 'ghi', pic: '✍️'}]},
  {pair: ['ng', 'ngh'], rule: 'Viết ngh trước e, ê, i; còn lại viết ng.', words: [{w: 'nghé', pic: '🐃'}, {w: 'ngựa', pic: '🐴'}, {w: 'ngô', pic: '🌽'}, {w: 'nghỉ', pic: '😌'}, {w: 'ngủ', pic: '😴'}, {w: 'nghệ'}]},
  {pair: ['s', 'x'], words: [{w: 'sách', pic: '📖'}, {w: 'xe', pic: '🚲'}, {w: 'sao', pic: '⭐'}, {w: 'xôi', pic: '🍙'}, {w: 'sữa', pic: '🥛'}, {w: 'xẻng'}, {w: 'sóc', pic: '🐿️'}, {w: 'xoài', pic: '🥭'}]},
  {pair: ['tr', 'ch'], words: [{w: 'trăng', pic: '🌙'}, {w: 'chăn'}, {w: 'trống', pic: '🥁'}, {w: 'chó', pic: '🐶'}, {w: 'tre', pic: '🎋'}, {w: 'chuối', pic: '🍌'}, {w: 'trâu', pic: '🐃'}, {w: 'chim', pic: '🐦'}]},
  {pair: ['l', 'n'], words: [{w: 'lá', pic: '🍃'}, {w: 'nón', pic: '👒'}, {w: 'lửa', pic: '🔥'}, {w: 'nấm', pic: '🍄'}, {w: 'lược'}, {w: 'nước', pic: '💧'}, {w: 'lợn', pic: '🐷'}, {w: 'nến', pic: '🕯️'}]},
  {pair: ['r', 'd'], words: [{w: 'rùa', pic: '🐢'}, {w: 'dê', pic: '🐐'}, {w: 'rau', pic: '🥬'}, {w: 'dừa', pic: '🥥'}, {w: 'rổ', pic: '🧺'}, {w: 'dép', pic: '🩴'}]},
];

/** Cặp vần dễ lẫn: ai/ay, an/ang, at/ac… (điền vần vào chỗ trống). */
export const RIME_PAIRS: {pair: [string, string]; words: {w: string; rime: string; pic?: string}[]}[] = [
  {pair: ['ai', 'ay'], words: [{w: 'tai', rime: 'ai', pic: '👂'}, {w: 'tay', rime: 'ay', pic: '✋'}, {w: 'hai', rime: 'ai', pic: '2️⃣'}, {w: 'váy', rime: 'ay', pic: '👗'}, {w: 'xoài', rime: 'ai', pic: '🥭'}, {w: 'bay', rime: 'ay', pic: '✈️'}]},
  {pair: ['an', 'ang'], words: [{w: 'bàn', rime: 'an'}, {w: 'thang', rime: 'ang', pic: '🪜'}, {w: 'lan', rime: 'an'}, {w: 'vàng', rime: 'ang'}, {w: 'đàn', rime: 'an'}, {w: 'bảng', rime: 'ang'}]},
  {pair: ['ac', 'at'], words: [{w: 'hát', rime: 'at', pic: '🎤'}, {w: 'lạc', rime: 'ac', pic: '🥜'}, {w: 'bát', rime: 'at', pic: '🥣'}, {w: 'nhạc', rime: 'ac', pic: '🎵'}, {w: 'cát', rime: 'at'}, {w: 'bác', rime: 'ac'}]},
  {pair: ['ong', 'ông'], words: [{w: 'ong', rime: 'ong', pic: '🐝'}, {w: 'bông', rime: 'ông', pic: '🌼'}, {w: 'bóng', rime: 'ong', pic: '⚽'}, {w: 'trống', rime: 'ông', pic: '🥁'}, {w: 'sông', rime: 'ông'}, {w: 'võng', rime: 'ong'}]},
];
