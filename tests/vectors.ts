import type { KrowOpts } from "../src/mod.ts";

type Vector = {
	factor: string;
	opts: KrowOpts;
	dk: string;
};

export const vectors: Vector[] = [
	{
		factor: "memory size 16 MiB",
		opts: { m: 16 * 1024, t: 1, s: 0 },
		dk: "151d4500511c5c047787d9575dba3251d70434dfd5572c0ecb18bb4ae073151c"
	},
	{
		factor: "memory size 32 MiB",
		opts: { m: 32 * 1024, t: 1, s: 0 },
		dk: "be038fac028344889ca1c660d22a38a514f9f4cf2fe3f4247d2ae99c564434fe"
	},
	{
		factor: "memory size 64 MiB",
		opts: { m: 64 * 1024, t: 1, s: 0 },
		dk: "31371b34949a8e47120a3c3dbb9b2005341ec63beb606a2687859861adcfdc86"
	},
	{
		factor: "memory size 128 MiB",
		opts: { m: 128 * 1024, t: 1, s: 0 },
		dk: "464274feee3fd28734079d96419c33e91656f0fc2acd6b0ff7677a22ce97c7dc"
	},
	{
		factor: "memory size 256 MiB",
		opts: { m: 256 * 1024, t: 1, s: 0 },
		dk: "ebb4749c9ef4ddc97117e1753446e2f59b7580d52f2a0e4cb76e87072eb779b6"
	},
	{
		factor: "memory size 512 MiB",
		opts: { m: 512 * 1024, t: 1, s: 0 },
		dk: "d07e0fcf47bf3b1daada7ca82f4d7ad4af9def0326724f2fa011f1b60288a324"
	},
	{
		factor: "time factor t=1",
		opts: { m: 64 * 1024, t: 1, s: 0 },
		dk: "31371b34949a8e47120a3c3dbb9b2005341ec63beb606a2687859861adcfdc86"
	},
	{
		factor: "time factor t=2",
		opts: { m: 64 * 1024, t: 2, s: 0 },
		dk: "73ee1a1be9431d701fea472a13a64955d47cf1ca469ed7652600cffc3c450d03"
	},
	{
		factor: "time factor t=3",
		opts: { m: 64 * 1024, t: 3, s: 0 },
		dk: "3cbe04fde6b6dbe653ebfd066d3b7168d8620e2eb6265011edf0c109647ef010"
	},
	{
		factor: "time factor t=4",
		opts: { m: 64 * 1024, t: 4, s: 0 },
		dk: "1b5ad4a53c8063e920d6aa2006c9d386ae7aae8a427e4286292cc30877a1da3c"
	},
	{
		factor: "time factor t=5",
		opts: { m: 64 * 1024, t: 5, s: 0 },
		dk: "89b1094c79e8a5a61ebbf41304729482db944b618a6dec10bbde5225da8e8696"
	},
	{
		factor: "security mode 100% DI",
		opts: { m: 64 * 1024, t: 2, s: 0 },
		dk: "73ee1a1be9431d701fea472a13a64955d47cf1ca469ed7652600cffc3c450d03"
	},
	{
		factor: "security mode s=25",
		opts: { m: 64 * 1024, t: 2, s: 25 },
		dk: "9b6d6c91751234dcaaaa2e98fc018da2b9299f0465a6195111ca108dafa0c123"
	},
	{
		factor: "security mode s=50",
		opts: { m: 64 * 1024, t: 2, s: 50 },
		dk: "67910c6027dcc5038c2af50e647787f070583924616d216e9263055dd896baf8"
	},
	{
		factor: "security mode s=75",
		opts: { m: 64 * 1024, t: 2, s: 75 },
		dk: "295137af2f622379a98262bf32622eb47666b82cc0b712da1767f8a9f9773560"
	},
	{
		factor: "security mode 100% DD",
		opts: { m: 64 * 1024, t: 2, s: 100 },
		dk: "322acc7cf09bf27481da0971c1b8b5009dab473a1fe85b21c0636175dc73a067"
	}
];
