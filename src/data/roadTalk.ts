// A visitor may give an eyewitness account even if no one nearby is
// talking about the road. Keep the question short enough for a phone.
export const roadReports = {
  rescued: {
    label: 'Hurt carter',
    replies: {
      archer: 'Was he under the trees? I saw the cart, but no one beside it. Poor lad.',
      'castle:guard:bridge': 'You bound his arm? Good. I’ll tell the next team across to leave him a seat.',
      'castle:guard:receiving': 'There’s room on an empty wagon. I’ll ask the drivers who’s heading his way.',
      elder: 'One arm in a sling and he’ll still try to lift the chest himself. I know the man.',
      guard: 'He’ll want a lift back. I’ll pass the word when they change the watch.',
      inspector: 'The man comes first. If the goods come late, I can put that down in the book.',
      porter: 'I’ve done a day’s work with one good hand. You remember who stops to help.',
      recruit: 'You stayed to bind it? They taught us that knot twice. I hope I remember it.',
      'village:alys': 'The poor fellow. All that way to come with one arm in a bandage.',
      'village:east': 'You stopped for him? I once sat half a day beside a broken wheel. I know what that means.',
      'village:edwin': 'If he comes here, he can sit under the porch. It’s dry up there.',
      'village:west': 'His arm, you say? Last I heard it was both legs. I’m glad you were there.',
    },
  },
  hunted: {
    label: 'Grey wolf',
    replies: {
      archer: 'So that’s what sent the birds up. I could see them from here, just above the trees.',
      'castle:guard:bridge': 'One less worry on the far bank. Still, keep your eyes on the bend.',
      elder: 'That grey one? I found its prints by my chopping block. I’ll sleep easier tonight.',
      guard: 'A grey wolf that close to the road? I’ll tell the others to keep an eye out for more.',
      inspector: 'A spooked donkey cost me half a load of oil last spring. You’ve done us a good turn.',
      porter: 'I’ll walk home all the same. I’ll just sing a little less loudly.',
      recruit: 'Did you hear it coming? I never hear a thing out there till it’s right beside me.',
      traveller: 'You got it? I’ve been listening for it the whole time I’ve been sitting here.',
      'village:alys': 'I’d sooner they kept to the hills. There are children out picking berries.',
      'village:east': 'I’d best tell Piers. He’s been walking the long way round for a week.',
      'village:edwin': 'Coming that close to people? It must have been hungry. Mind the rest of the pack.',
      'village:west': 'I thought Giles was pulling my leg about that wolf. I owe him a drink.',
    },
  },
  delivered: {
    label: 'Rowan’s cart',
    replies: {
      archer: 'You walked him in? From up here all I could see was the top of that load.',
      'castle:guard:bridge': 'You kept Rowan company on the way in? He looked ready to kiss the bridge.',
      elder: 'That little donkey knows the road better than Rowan does. Glad they both got in.',
      guard: 'Rowan got through with the load? Good. We were counting on it.',
      inspector: 'Right through from Warden Hallow? I’ll put your name beside his on the receipt.',
      porter: 'I’d sooner lift it off the cart than carry it all the way from the village. Well done.',
      recruit: 'All the way to the gate? I’ve only ever walked as far as the middle of the bridge.',
      'village:alys': 'Rowan got there? Good. I can stop worrying about that donkey.',
      'village:east': 'Odo was looking up the road every five minutes. He’ll be pleased.',
      'village:edwin': 'That’s a long road to walk twice. Take a minute on the steps.',
      'village:west': 'You got him there in one piece? Remind Odo if he tries to charge you full price.',
    },
  },
} as const;

export type Report = keyof typeof roadReports;
export const reports = Object.keys(roadReports) as Report[];
