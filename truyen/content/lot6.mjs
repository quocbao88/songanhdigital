import {article} from './curated.mjs';

const fairyTale = 'Cổ tích thế giới';
const fable = 'Ngụ ngôn Aesop';
const kindness = 'Chuyện tử tế';
const gutenberg = 'https://www.gutenberg.org';
const eva = 'https://eva.vn/nuoi-con-iq-eq';
const truyenCoTich = 'https://truyencotich.top/doc-truyen';
const andersenTales = `${gutenberg}/cache/epub/27200/pg27200-images.html`;

// Use the discovery links for reference and write from the credited editions.
const entries = [
  {
    id: 'nam-hat-dau',
    title: 'Năm hạt đậu',
    topic: fairyTale,
    author: 'Hans Christian Andersen',
    edition: 'Kể lại từ The Pea Blossom, bản J. H. Stickney (1915).',
    source: `${gutenberg}/cache/epub/32572/pg32572-images.html#Page_21`,
    discovery: `${eva}/truyen-co-tich-nam-hat-dau-c429a684590.html`,
    alt: 'Bé gái ngắm dây đậu nở hoa bên cửa sổ.',
    paragraphs: [
      'Năm hạt đậu nằm chung trong một quả. Khi quả chín, một cậu bé tách vỏ ra. Năm hạt lăn đi, mỗi hạt một nơi.',
      'Một hạt rơi vào khe gỗ cạnh cửa sổ. Chỗ ấy có ít đất ẩm. Sáng nọ, hạt nứt vỏ và nhú lên một mầm xanh.',
      'Bên cửa sổ có một cô bé đang ốm. Ngày nào em cũng nhìn cây lớn thêm. Mẹ cắm một que nhỏ để dây đậu leo lên.',
      'Khi hoa đậu nở, bé đã có thể tự ngồi dậy. Em mở cửa sổ đón nắng. Em đưa tay chạm nhẹ vào bông hoa.',
    ],
  },
  {
    id: 'ba-chu-de-qua-cau',
    title: 'Ba chú dê qua cầu',
    topic: fairyTale,
    author: 'Dân gian Na Uy',
    edition: 'Phỏng theo The Three Billy-Goats Gruff, bản G. W. Dasent (1862).',
    source: `${gutenberg}/files/64189/64189-h/64189-h.htm#Page_284`,
    discovery: `${eva}/truyen-co-tich-ba-chu-de-con-c429a685404.html`,
    alt: 'Ba chú dê trên cầu gỗ, bên kia là đồng cỏ.',
    paragraphs: [
      'Ba chú dê thấy một đồng cỏ xanh bên kia suối. Muốn sang đó, cả ba phải đi qua một cây cầu gỗ. Dưới cầu có một con quỷ canh lối.',
      'Dê út bước lên trước. Con quỷ nghe tiếng chân liền ló đầu ra. Dê út nói rằng anh mình còn ở phía sau. Nó được đi qua.',
      'Dê nhỡ cũng qua cầu như thế. Đến lượt dê cả, con quỷ leo lên chắn đường. Dê cả hạ đầu, húc nó ngã ùm xuống suối.',
      'Nước nông nên con quỷ bò được lên bờ. Nó bỏ đi. Ba anh em gặp nhau trên đồi và cùng ăn cỏ non.',
    ],
  },
  {
    id: 'ga-henny-penny',
    title: 'Cô gà và quả sồi',
    topic: fairyTale,
    author: 'Dân gian Anh',
    edition: 'Phỏng theo Henny-Penny trong English Fairy Tales, bản Flora Annie Steel (1918).',
    source: `${gutenberg}/files/17034/17034-h/17034-h.htm#HENNY_PENNY`,
    discovery: `${eva}/truyen-co-tich-co-ga-mai-henny-penny-c429a688308.html`,
    alt: 'Một quả sồi rơi cạnh chân cô gà, vịt và ngỗng đứng gần.',
    paragraphs: [
      'Cô Gà đang kiếm ăn dưới gốc sồi. Bỗng có vật gì rơi trúng đầu cô. Cô giật mình nghĩ bầu trời sắp sập.',
      'Gà chạy đi báo tin. Vịt và Ngỗng nghe vậy cũng chạy theo. Đến ngã ba, Ngỗng dừng lại và hỏi Gà đã thấy vật gì rơi.',
      'Gà nghĩ một lúc rồi dẫn hai bạn về gốc cây. Đúng lúc đó, gió thổi qua. Một quả sồi rơi xuống ngay trước chân họ.',
      'Gà ngước nhìn lên. Trên cành còn nhiều quả sồi. Cô thở phào và cùng các bạn quay về sân.',
    ],
  },
  {
    id: 'goldilocks-va-ba-chu-gau',
    title: 'Cô bé Tóc Vàng và ba chú gấu',
    topic: fairyTale,
    author: 'Dân gian Anh',
    edition: 'Phỏng theo The Story of the Three Bears, bản Flora Annie Steel (1918).',
    source: `${gutenberg}/files/17034/17034-h/17034-h.htm#THE_STORY_OF_THE_THREE_BEARS`,
    discovery: `${eva}/truyen-co-tich-co-be-goldilocks-va-ba-chu-gau-c429a684847.html`,
    alt: 'Cô bé tóc vàng và ba chú gấu trước căn nhà gỗ.',
    paragraphs: [
      'Ba chú gấu nấu cháo rồi ra ngoài dạo mát. Họ để ba bát cháo trên bàn cho nguội. Cô bé Tóc Vàng đi ngang và ghé vào nhà.',
      'Bát lớn còn nóng. Bát vừa đã nguội. Cô bé ăn hết bát nhỏ vì cháo vừa ấm. Sau đó, em ngồi thử ghế nhỏ và làm gãy ghế.',
      'Lên gác, em thấy ba chiếc giường. Em nằm xuống chiếc nhỏ nhất rồi ngủ quên. Khi ba chú gấu về, gấu con thấy em trên giường của mình.',
      'Cô bé tỉnh dậy và xin lỗi. Em cùng gấu con nhặt những mảnh ghế gãy. Lần sau, em nhớ gõ cửa và chờ chủ nhà lên tiếng.',
    ],
  },
  {
    id: 'tho-nhoi-bong',
    title: 'Chú thỏ nhồi bông',
    topic: fairyTale,
    author: 'Margery Williams',
    edition: 'Kể lại từ The Velveteen Rabbit (1922).',
    source: 'https://digital.library.upenn.edu/women/williams/rabbit/rabbit.html',
    discovery: `${eva}/truyen-co-tich-chu-tho-nhoi-bong-c429a692402.html`,
    alt: 'Cậu bé và chú thỏ đồ chơi trong vườn.',
    cover: `${gutenberg}/files/11757/11757-h/images/spring.jpg`,
    illustrator: 'William Nicholson',
    paragraphs: [
      'Cậu bé có một chú thỏ nhồi bông. Mỗi tối, cậu ôm thỏ khi ngủ. Hai bạn còn chơi trong vườn khi trời đẹp.',
      'Thỏ đã sờn lông vì được ôm nhiều. Nhưng cậu bé vẫn thích thỏ nhất. Một hôm, cậu bị ốm và phải nằm nghỉ lâu ngày.',
      'Khi cậu khỏe lại, người lớn dọn đồ trong phòng. Thỏ bị để ngoài sân. Chú nhớ cậu bé và rơi một giọt nước mắt.',
      'Từ chỗ giọt nước rơi, một bông hoa mọc lên. Bà tiên bước ra và biến chú thành thỏ thật. Mùa sau, chú quay lại vườn thăm cậu.',
    ],
  },
  {
    id: 'androcles-va-su-tu',
    title: 'Chàng trai và sư tử biết ơn',
    topic: fable,
    author: 'Ngụ ngôn cổ',
    edition: 'Phỏng theo Androcles trong tuyển tập ngụ ngôn của Joseph Jacobs (1894).',
    source: `${gutenberg}/cache/epub/28/pg28-images.html#chap23`,
    discovery: `${eva}/truyen-co-tich-nguoi-dan-ong-va-con-su-tu-biet-on-c429a692620.html`,
    alt: 'Chàng trai giúp sư tử lấy chiếc gai khỏi chân.',
    paragraphs: [
      'Một chàng trai đi lạc vào hang đá. Trong hang có một con sư tử đang rên. Nó giơ bàn chân lên nhưng không bước nổi.',
      'Chàng trai thấy một chiếc gai lớn cắm ở chân sư tử. Chàng nhẹ tay lấy chiếc gai ra. Sư tử hết đau và không làm hại chàng.',
      'Một thời gian sau, người ta đưa cả hai tới một sân lớn. Ai cũng nghĩ sư tử sẽ lao vào chàng trai. Nhưng nó nhận ra người bạn cũ.',
      'Sư tử chạy đến, nằm xuống cạnh chàng. Mọi người nghe chuyện chiếc gai. Họ mở cửa cho cả hai ra đi.',
    ],
  },
  {
    id: 'dai-bang-va-bo-canh-cung',
    title: 'Đại bàng và bọ cánh cứng',
    topic: fable,
    author: 'Aesop',
    edition: 'Phỏng theo The Eagle and the Beetle trong The Aesop for Children (1919).',
    source: `${gutenberg}/cache/epub/19994/pg19994-images.html#img_images_i073_th.jpg`,
    discovery: `${truyenCoTich}/dai-bang-va-bo-canh-cung`,
    alt: 'Bọ cánh cứng bay tới gần tổ đại bàng.',
    cover: `${gutenberg}/cache/epub/19994/images/i073.jpg`,
    illustrator: 'Milo Winter',
    paragraphs: [
      'Thỏ chạy đến nhờ Bọ giúp. Đại bàng đang đuổi theo Thỏ. Bọ xin Đại bàng tha cho bạn, nhưng Đại bàng không chịu nghe.',
      'Bọ nhớ chuyện đó. Khi Đại bàng rời tổ đi kiếm ăn, Bọ bay lên và đẩy trứng ra khỏi tổ. Đại bàng dời tổ lên cao hơn.',
      'Bọ vẫn tìm được chỗ mới. Đại bàng phải nhờ thần Dớt giữ trứng hộ. Thấy Bọ vo ve tới gần, thần giật mình làm rơi trứng.',
      'Đại bàng ngạc nhiên vì Bọ nhỏ mà kiên trì. Từ đó, nó không còn coi thường lời của những con vật bé hơn mình.',
    ],
  },
  {
    id: 'cau-be-chep-thu',
    title: 'Cậu bé chép thư',
    topic: kindness,
    author: 'Edmondo De Amicis',
    edition: 'Kể lại từ The Little Florentine Scribe trong Cuore, bản tiếng Anh của Isabel F. Hapgood (1915).',
    source: `${gutenberg}/cache/epub/28961/pg28961-images.html`,
    discovery: `${truyenCoTich}/cau-be-viet-thue`,
    alt: 'Một cậu bé nắn nót viết bên đèn dầu.',
    paragraphs: [
      'Cha cậu bé phải chép địa chỉ lên nhiều phong thư. Ông thường làm đến khuya. Thấy cha mỏi tay, cậu muốn giúp.',
      'Mỗi tối, cậu đợi cha đi ngủ rồi ngồi vào bàn chép thư. Sáng ra, cậu mệt và gật gù trong lớp. Cha tưởng cậu ham chơi nên nhắc cậu học bài.',
      'Một đêm, cha nghe tiếng bút và quay lại. Ông thấy con đang viết một phong thư. Lúc ấy, ông hiểu vì sao con hay buồn ngủ.',
      'Cha ôm cậu vào lòng. Ông bảo con đi ngủ cho khỏe. Hôm sau, cả hai cùng bàn cách san sẻ việc nhà.',
    ],
  },
  {
    id: 'aladdin-va-den-than',
    title: 'A-la-đin và cây đèn thần',
    topic: fairyTale,
    author: 'Nghìn lẻ một đêm',
    edition: 'Kể lại từ Aladdin and the Wonderful Lamp trong The Blue Fairy Book (1889).',
    source: `${gutenberg}/cache/epub/503/pg503-images.html#link2H_4_0008`,
    discovery: `${truyenCoTich}/aladdin-va-cay-den-than`,
    alt: 'A-la-đin nhấc chiếc đèn đồng, khói xanh nhẹ bay lên.',
    paragraphs: [
      'Một người lạ nhờ A-la-đin xuống hang lấy chiếc đèn cũ. Khi cậu xin được kéo lên trước, ông ta bỏ đi. Cậu nhờ chiếc nhẫn thần đưa mình về nhà.',
      'Mẹ cậu lau cây đèn cho sạch. Một vị thần hiện ra và mang đến thức ăn. A-la-đin giữ chiếc đèn và dùng nó để giúp gia đình.',
      'Người lạ quay lại, rao đổi đèn mới lấy đèn cũ. Người trong nhà không biết chuyện nên đưa đèn cho ông ta. Ông ta liền giấu đèn đi.',
      'A-la-đin cùng công chúa tìm chỗ ông ta giấu đèn. Họ lấy lại được nó và đưa mọi người về nhà an toàn.',
    ],
  },
  {
    id: 'vit-con-xau-xi',
    title: 'Chú vịt con và đàn thiên nga',
    topic: fairyTale,
    author: 'Hans Christian Andersen',
    edition: 'Kể lại từ The Ugly Duckling (1843).',
    source: `${andersenTales}#ugly_duc`,
    discovery: `${truyenCoTich}/vit-con-xau-xi`,
    alt: 'Chim non màu xám bên hồ, gần hai chú thiên nga trắng.',
    paragraphs: [
      'Trong ổ trứng nhà Vịt có một quả to. Khi vỏ nứt, một chú chim xám bước ra. Chú bơi rất giỏi nhưng trông khác các bạn vịt.',
      'Có bạn chê bộ lông của chú. Chú buồn, bơi ra xa và ẩn bên đám lau. Suốt mùa lạnh, chú mong có bạn cùng bơi.',
      'Mùa xuân đến. Một đàn thiên nga đáp xuống hồ. Chú rụt rè bơi lại gần. Cả đàn nghiêng đầu chào chú.',
      'Nhìn xuống mặt nước, chú thấy một chú thiên nga trắng. Đó chính là bóng của chú. Chú vỗ đôi cánh mới rồi bơi theo đàn.',
    ],
  },
  {
    id: 'cong-chua-va-hat-dau',
    title: 'Công chúa và hạt đậu',
    topic: fairyTale,
    author: 'Hans Christian Andersen',
    edition: 'Kể lại từ The Princess and the Pea (1835).',
    source: `${andersenTales}#princess`,
    discovery: `${truyenCoTich}/nang-cong-chua-va-hat-dau`,
    alt: 'Một hạt đậu xanh nằm dưới chồng đệm cao trong phòng công chúa.',
    paragraphs: [
      'Một tối mưa to, có cô gái đến gõ cửa cung điện. Cô nói mình là công chúa. Áo cô ướt sũng và chân đầy bùn.',
      'Hoàng hậu mời cô vào nghỉ. Bà muốn thử xem cô có dễ nhận ra vật nhỏ không. Bà đặt một hạt đậu xuống giường rồi chồng nhiều tấm đệm lên.',
      'Sáng ra, hoàng hậu hỏi cô ngủ có ngon không. Cô gái lắc đầu. Cô nói suốt đêm có vật gì cộm dưới lưng.',
      'Hoàng hậu nhấc hết đệm lên. Ở dưới cùng là hạt đậu xanh bé xíu. Sau này, bà cất hạt đậu để nhớ đêm mưa đó.',
    ],
  },
  {
    id: 'bo-ao-moi-cua-nha-vua',
    title: 'Bộ áo mới của nhà vua',
    topic: fairyTale,
    author: 'Hans Christian Andersen',
    edition: 'Phỏng theo The Emperor’s New Clothes (1837).',
    source: `${gutenberg}/cache/epub/1597/pg1597-images.html#link2H_4_0001`,
    discovery: `${truyenCoTich}/bo-quan-ao-moi-cua-hoang-de`,
    alt: 'Một em nhỏ chỉ cho mọi người thấy nhà vua đang mặc áo lót trắng.',
    paragraphs: [
      'Nhà vua thích áo đẹp. Hai người thợ đến xin may cho vua một bộ áo mới. Họ bảo chỉ người giỏi mới nhìn thấy thứ vải đặc biệt.',
      'Họ ngồi bên khung cửi trống. Ai tới xem cũng giả vờ khen đẹp vì sợ bị chê. Nhà vua cũng làm theo khi hai thợ đưa tay như đang mặc áo cho ông.',
      'Vua đi dạo qua phố trong chiếc áo lót trắng. Bé đứng bên đường nói to rằng vua vẫn mặc áo cũ. Mọi người nhìn kỹ rồi gật đầu.',
      'Vua đỏ mặt. Ông hiểu ra hai người thợ đã lừa mình. Từ đó, ông tập nghe cả những lời thật khó nghe.',
    ],
  },
];

export default entries.map(entry => {
  const credits = {
    edition: entry.edition,
    illustrator: entry.illustrator ?? 'Tủ truyện Song Anh',
    rights: 'Tranh tạo riêng cho tủ bằng ImageGen.',
    originalUrl: entry.discovery,
  };
  if (entry.illustrator) credits.rights = 'Tranh từ ấn bản thuộc phạm vi công cộng.';
  const cover = entry.cover ?? `/story-art/lot6/${entry.id}.webp`;
  return article('lot6', entry.id, entry.title, entry.topic, entry.author, entry.paragraphs, entry.alt, cover, entry.source, credits);
});
